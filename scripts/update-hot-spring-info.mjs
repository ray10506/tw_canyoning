// Round-trip total_distance_km for all 5 hot springs; spring_characteristics(_en) for 嘎拉賀/芽丁/栗松/精英.
// Distance: round trip from GPX (haversine, 2D). Spring data: 臺灣溫泉露頭資訊網, latest sample, accessed 2026-12-16.
// Usage: PB_EMAIL=.. PB_PASSWORD=.. node scripts/update-hot-spring-info.mjs [--apply]
import { writeFileSync } from 'node:fs'

const PB_URL = 'https://raych-pocketbase.fly.dev'
const SRC = 'https://hotspring.gsmma.gov.tw/map'
const ACCESSED = '2026-12-16'

const zh = (quality, ph, temp, date) =>
  `泉質：${quality}。\npH：${ph}；露頭溫度：${temp}°C（調查日期：${date}）。\n出露岩層：變質岩區。\n來源：臺灣溫泉露頭資訊網（查閱：${ACCESSED}）\n${SRC}`
const en = (quality, ph, temp, date) =>
  `Spring type: ${quality}.\npH: ${ph}; recorded spring-outcrop temperature: ${temp}°C (surveyed ${date}).\nGeological setting: metamorphic rock.\nSource: Taiwan Hot Spring Outcrop Information website (accessed ${ACCESSED})\n${SRC}`

const updates = {
  // 馬陵: GPX 5.99 km one-way (ends at spring) → round trip
  pflnfr4cnfl7xtp: { total_distance_km: 12, total_time: '8 hrs' },
  // GPX one-way 1.49 km to spring → round trip
  go03bb11zdb7urr: { total_distance_km: 3, spring_characteristics: zh('中性碳酸氫鈉泉', 7.67, 52.7, '2012-01-02'), spring_characteristics_en: en('neutral sodium bicarbonate spring', 7.67, 52.7, '2012-01-02') },
  // GPX one-way 2.69 km from 下切點 + ~0.5 km forest road from parking → round trip
  g8uory5pey6lqdl: { total_distance_km: 6.4, spring_characteristics: zh('中性碳酸氫鹽泉', 6.5, 55, '2007-01-27'), spring_characteristics_en: en('neutral bicarbonate spring', 6.5, 55, '2007-01-27') },
  // GPX already a round trip
  qj4y2g3glaao15f: { total_distance_km: 2.9, spring_characteristics: zh('鹼性碳酸氫鈉泉', 7.81, 51.3, '2013-12-09'), spring_characteristics_en: en('alkaline sodium bicarbonate spring', 7.81, 51.3, '2013-12-09') },
  // no GPX; parking → spring_gps ≈ 75 m straight line, round trip
  dxfrkba9aw28134: { total_distance_km: 0.15, spring_characteristics: zh('中性碳酸氫鈉泉', 6.98, 62.7, '2011-11-06'), spring_characteristics_en: en('neutral sodium bicarbonate spring', 6.98, 62.7, '2011-11-06') },
}

const apply = process.argv.includes('--apply')
const { PB_EMAIL, PB_PASSWORD } = process.env
if (!PB_EMAIL || !PB_PASSWORD) { console.error('Missing PB_EMAIL / PB_PASSWORD'); process.exit(1) }

const auth = await fetch(`${PB_URL}/api/collections/_superusers/auth-with-password`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identity: PB_EMAIL, password: PB_PASSWORD }),
}).then(r => r.json())
if (!auth.token) { console.error('Auth failed:', auth); process.exit(1) }
const headers = { Authorization: auth.token, 'Content-Type': 'application/json' }
const url = id => `${PB_URL}/api/collections/hot_spring/records/${id}`

const before = []
for (const id of Object.keys(updates)) {
  const r = await fetch(url(id), { headers }).then(r => r.json())
  if (!r.id) { console.error('Missing record', id, r); process.exit(1) }
  before.push(r)
  console.log(`${r.name}: ${r.total_distance_km} → ${updates[id].total_distance_km} km`)
}
if (!apply) { console.log('\nDry run. Add --apply to write.'); process.exit(0) }

const backup = `hot_spring-info-backup-${Date.now()}.local`
writeFileSync(backup, JSON.stringify(before))
console.log('Backup:', backup)
for (const [id, body] of Object.entries(updates)) {
  const res = await fetch(url(id), { method: 'PATCH', headers, body: JSON.stringify(body) })
  console.log(id, res.ok ? 'updated' : `FAILED ${res.status} ${await res.text()}`)
}
