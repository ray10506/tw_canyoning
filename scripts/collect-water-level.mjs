import PocketBase from 'pocketbase'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const collection = 'water_level_observations'
const source = 'https://opendata.wra.gov.tw/api/v2/73c4c3de-4045-4765-abeb-89f9f9cd5ff0?format=JSON'
const stations = new Set(JSON.parse(readFileSync(new URL('../src/data/water-stations.json', import.meta.url))).map(s => s.id))

export function observation(record, now = Date.now()) {
  if (!stations.has(record.stationid) || ![true, 'true'].includes(record.checkresult)) return null
  if (typeof record.waterlevel !== 'number' && typeof record.waterlevel !== 'string') return null
  if (String(record.waterlevel).trim() === '') return null
  const level = Number(record.waterlevel)
  const rawTime = record.datetime
  if (typeof rawTime !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(rawTime)) return null
  // WRA's offset-free timestamps use Taiwan time, including on UTC runners.
  const time = Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(rawTime) ? rawTime : `${rawTime}+08:00`)
  if (!Number.isFinite(level) || level <= -999 || !Number.isFinite(time) || time > now + 300_000 || time < now - 90 * 86400_000) return null
  return { station_id: record.stationid, observed_at: new Date(time).toISOString(), level_m: level }
}

class CollectionError extends Error {}

export function errorDetails(error) {
  // PocketBase wraps transport errors. Never print credentials, URLs or response bodies.
  const details = new Set()
  if (error instanceof CollectionError || error.message === 'fetch failed') details.add(error.message)
  for (let e = error; e; e = e.originalError ?? e.cause) {
    if (e.status) details.add(`HTTP ${e.status}`)
    for (const item of [e, ...(e.errors ?? [])]) {
      if (/^[A-Z][A-Z0-9_]+$/.test(item.code)) details.add(item.code)
    }
    if (e.name === 'TimeoutError') details.add('TimeoutError')
    if (e.originalError === e || e.cause === e) break
  }
  return [...details].join(' ') || error.name
}

export async function fetchObservations() {
  const start = Date.now()
  const response = await fetch(source, { signal: AbortSignal.timeout(60_000) })
  const type = response.headers.get('content-type')?.split(';')[0]
  console.log(`WRA HTTP ${response.status} ${type} after ${Date.now() - start}ms`)
  const body = await response.text()
  if (/^\s*</.test(body)) {
    const id = body.match(/support ID is:\s*(\d+)/i)?.[1]
    console.error(/Request Rejected/i.test(body) ? 'WRA Request Rejected' : 'WRA returned HTML', id ? `Support ID ${id}` : '')
    throw new CollectionError('Unexpected HTML')
  }
  if (!response.ok) throw new CollectionError('WRA HTTP error')
  const records = JSON.parse(body)
  if (!Array.isArray(records)) throw new CollectionError('Invalid WRA response')
  const now = Date.now()
  const rows = records.map(r => observation(r, now)).filter(Boolean)
  console.log(`WRA: ${rows.length}/${records.length} valid observations`)
  if (!rows.length) throw new CollectionError('WRA returned no valid observations')
  return rows
}

let stage = 'configuration'
async function main() {
  const { PB_URL, PB_EMAIL, PB_PASSWORD } = process.env
  if (!PB_URL || !PB_EMAIL || !PB_PASSWORD) throw new CollectionError('PB_URL, PB_EMAIL and PB_PASSWORD are required.')
  const pb = new PocketBase(PB_URL)
  stage = 'PocketBase login'
  await pb.collection('_superusers').authWithPassword(PB_EMAIL, PB_PASSWORD)
  if (process.argv.includes('--setup')) {
    stage = 'PocketBase setup'
    try {
      await pb.collections.getOne(collection)
    } catch (error) {
      if (error.status !== 404) throw error
      await pb.collections.create({
        name: collection, type: 'base', listRule: '', viewRule: '',
        createRule: null, updateRule: null, deleteRule: null,
        fields: [
          { name: 'station_id', type: 'text', required: true },
          { name: 'observed_at', type: 'date', required: true },
          { name: 'collected_at', type: 'date', required: true },
          { name: 'level_m', type: 'number' },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_water_station_time ON water_level_observations (station_id, observed_at)', 'CREATE INDEX idx_water_time ON water_level_observations (observed_at)'],
      })
    }
  }
  stage = 'WRA opendata.wra.gov.tw'
  console.log('PocketBase login OK. Fetching WRA observations.')
  const rows = await fetchObservations()
  const now = Date.now()
  let inserted = 0
  for (const row of rows) {
    stage = 'PocketBase lookup'
    const filter = pb.filter('station_id = {:station} && observed_at = {:time}', { station: row.station_id, time: row.observed_at.replace('T', ' ') })
    if ((await pb.collection(collection).getList(1, 1, { filter })).items.length) continue
    stage = 'PocketBase insert'
    await pb.collection(collection).create({ ...row, collected_at: new Date(now).toISOString() })
    inserted++
  }
  if (process.argv.includes('--skip-cleanup')) {
    console.log(`Water levels: ${inserted} inserted, ${rows.length - inserted} unchanged, cleanup skipped.`)
    return
  }
  console.log(`PocketBase: ${inserted} inserted, ${rows.length - inserted} unchanged. Starting 90-day cleanup.`)
  stage = 'PocketBase cleanup'
  const filter = pb.filter('observed_at < {:cutoff}', { cutoff: new Date(now - 90 * 86400_000).toISOString().replace('T', ' ') })
  let deleted = 0
  while (true) {
    const { items } = await pb.collection(collection).getList(1, 100, { filter, fields: 'id', skipTotal: true })
    if (!items.length) break
    for (let i = 0; i < items.length; i += 5) {
      const batch = items.slice(i, i + 5)
      await Promise.all(batch.map(item => pb.collection(collection).delete(item.id)))
      deleted += batch.length
    }
    if (deleted % 1000 === 0) console.log(`PocketBase: ${deleted} expired observations removed`)
  }
  console.log(`Water levels: ${inserted} inserted, ${rows.length - inserted} unchanged, ${deleted} expired.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(`Water collection failed [${stage}]: ${errorDetails(error)}`)
    process.exitCode = 1
  })
}
