import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createSSRApp } from 'vue'
import { renderToString } from '@vue/server-renderer'

globalThis.localStorage = { getItem: () => null, setItem() {} }
globalThis.ResizeObserver = class { observe() {} disconnect() {} }
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: Detail } = await server.ssrLoadModule('/src/components/RouteDetail.vue')
  async function render(data) {
    const context = {}
    await renderToString(createSSRApp(Detail, { item: { kind: 'route', data: { name: 'Fixture', type: '野溪溫泉', ...data } } }), context)
    return Object.values(context.teleports || {}).join('')
  }
  const reported = await render({ route_metrics: { method: 'source_reported_not_recomputed', ascent_m: 133.24, descent_m: 149.06, elevation_range_m: 72.52 } })
  assert.match(reported, /133\.24/)
  assert.match(reported, /149\.06/)
  assert.doesNotMatch(reported, /class="ele-svg"/)
  const track = await render({ gpx_track: '[[[24,121,100],[24.001,121.001,110],[24.002,121.002,105]]]', route_metrics: { ascent_m: 10, descent_m: 5 } })
  assert.match(track, /class="ele-svg"/)
  assert.match(track, /110m/)
  assert.equal((track.match(/class="gpx-dl-btn"/g) || []).length, 1)
  const unknown = await render({ route_metrics: { method: 'source_reported_not_recomputed', ascent_m: null, descent_m: null } })
  assert.doesNotMatch(unknown, /class="ele-svg"/)
  assert.doesNotMatch(unknown, /↑ 0m/)
  const drop = await render({ route_metrics: { reported_vertical_drop_m: 60 } })
  assert.match(drop, /來源記載公路至溪床落差（非累積下降） 60m/)
  assert.doesNotMatch(drop, /class="ele-svg"/)
  assert.doesNotMatch(drop, /↓ 60m/)
  console.log('Hot spring detail renders track profiles, source-only metrics and missing elevations correctly.')
} finally {
  await server.close()
}
