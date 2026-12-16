import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
const code = ts.transpileModule(readFileSync('src/lib/routeGpx.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText
const { routeGpx } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
assert.equal(routeGpx('', '24.0304731, 121.1974966'), null)
for (const value of ['', 'null', '{}', 'invalid', '[null, {}, {"lat":91,"lon":121}]'])
  assert.equal(routeGpx('', value), null)
const track = [[[24, 121], [24.1, 121.1]]]
const waypoints = [{ lat: 24, lon: 121, name: 'Spring' }]
assert.deepEqual(routeGpx('', JSON.stringify(waypoints)), { track: [], waypoints })
assert.deepEqual(routeGpx(JSON.stringify(track), 'invalid'), { track, waypoints: [] })
assert.deepEqual(routeGpx(track, waypoints), { track, waypoints })
console.log('GPX parsing: coordinate-only detail and valid track/waypoint cases passed.')
