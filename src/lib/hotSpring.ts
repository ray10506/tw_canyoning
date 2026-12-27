/** "lat, lon" if both are finite and in range, else ''. */
function pair(lat: unknown, lon: unknown): string {
  return typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat) && Number.isFinite(lon) &&
    Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? `${lat}, ${lon}` : ''
}

/** Parses a "lat, lon" text field. */
function textPair(value: unknown): string {
  if (typeof value !== 'string') return ''
  const parts = value.split(',').map(part => part.trim())
  return parts.length === 2 && parts.every(Boolean) ? pair(Number(parts[0]), Number(parts[1])) : ''
}

export function hotSpringRoute(record: Record<string, any>) {
  let gps = ''
  try {
    const point = JSON.parse(record.gpx_track || '[]')[0]?.[0]
    if (Array.isArray(point)) gps = pair(point[0], point[1])
  } catch { /* Try the explicitly supplied parking point below. */ }
  gps ||= textPair(record.parking_gps)
  let markerGps = gps
  if (record.id === 'pflnfr4cnfl7xtp') {
    try {
      const point = JSON.parse(record.gpx_waypoint || '[]').find((p: any) => p.seq === 16)
      markerGps = (point && pair(point.lat, point.lon)) || markerGps
    } catch { /* Keep the track start if the designated waypoint is unavailable. */ }
  }
  const spring = textPair(record.spring_gps)
  if (spring) {
    markerGps = spring
    if (!gps || !record.gpx_track) gps = markerGps
  }
  return { ...record, type: '野溪溫泉', gps, marker_gps: markerGps, gpx_waypoints: record.gpx_waypoint || '' }
}
