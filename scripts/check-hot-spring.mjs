import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
const code = ts.transpileModule(readFileSync('src/lib/hotSpring.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText
const { hotSpringRoute } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
const record = { id: 'spring', name: '溫泉', gpx_track: '[[[24,121,800],[24.1,121.1]]]', gpx_waypoint: '[{"seq":1,"lat":24,"lon":121}]' }
const route = hotSpringRoute(record)
assert.equal(route.type, '野溪溫泉')
assert.equal(route.gps, '24, 121')
assert.equal(route.gpx_waypoints, record.gpx_waypoint)
assert.equal(route.gpx_track, record.gpx_track)
const maling = { ...record, id: 'pflnfr4cnfl7xtp', gpx_waypoint: JSON.stringify([{ seq: 16, lat: 24.22912473997281, lon: 121.05536839918692 }]) }
assert.equal(hotSpringRoute(maling).marker_gps, '24.22912473997281, 121.05536839918692')
assert.equal(hotSpringRoute(maling).gps, '24, 121')
assert.equal(hotSpringRoute({ ...maling, id: 'other' }).marker_gps, '24, 121')
for (const gpx_waypoint of ['[]', 'invalid', '[{"seq":16,"lat":null,"lon":121}]', '[{"seq":16,"lat":91,"lon":121}]'])
  assert.equal(hotSpringRoute({ ...maling, gpx_waypoint }).marker_gps, '24, 121')
for (const track of ['', 'invalid', '[]', '[[[91,121]]]', '[[[24,181]]]', '[[[null,121]]]', '[[["24",121]]]'])
  assert.equal(hotSpringRoute({ gpx_track: track }).gps, '')
console.log('Hot spring track anchor and waypoint mapping passed.')
assert.equal(hotSpringRoute({ parking_gps: '24.031125, 121.197675' }).gps, '24.031125, 121.197675')
assert.equal(hotSpringRoute({ ...record, parking_gps: '25, 121' }).gps, '24, 121')
for (const parking_gps of ['', ',121', '24,', '91,121', '24,181', 'NaN,121', '24,121,10'])
  assert.equal(hotSpringRoute({ parking_gps }).gps, '')
const jingying = hotSpringRoute({ spring_gps: '24.0304731, 121.1974966', parking_gps: '24.031125, 121.197675' })
assert.equal(jingying.marker_gps, '24.0304731, 121.1974966')
assert.equal(jingying.gps, jingying.marker_gps)
assert.equal(jingying.parking_gps, '24.031125, 121.197675')
assert.equal(hotSpringRoute({ ...record, spring_gps: '25, 122' }).gps, '24, 121')
assert.equal(hotSpringRoute({ ...record, spring_gps: '25, 122' }).marker_gps, '25, 122')
for (const spring_gps of ['', ',121', '24,', '91,121', '24,181', 'NaN,121', '24,121,10'])
  assert.equal(hotSpringRoute({ ...record, spring_gps }).marker_gps, '24, 121')
