/** Invalid optional GPX data must not prevent a route detail from opening. */
export function routeGpx(trackValue: unknown, waypointValue: unknown) {
  function array(value: unknown): any[] {
    try {
      const parsed = typeof value === 'string' ? JSON.parse(value) : value
      return Array.isArray(parsed) ? parsed : []
    } catch { return [] }
  }
  const track = array(trackValue)
  const waypoints = array(waypointValue).filter(p => p &&
    Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180)
  return track.length || waypoints.length ? { track, waypoints } : null
}
