export function hotSpringRoute(record: Record<string, any>) {
  let gps = ''
  try {
    const point = JSON.parse(record.gpx_track || '[]')[0]?.[0]
    if (Array.isArray(point) && typeof point[0] === 'number' && typeof point[1] === 'number' &&
        Number.isFinite(point[0]) && Number.isFinite(point[1]) && Math.abs(point[0]) <= 90 && Math.abs(point[1]) <= 180)
      gps = `${point[0]}, ${point[1]}`
  } catch { /* Try the explicitly supplied parking point below. */ }
  if (!gps && typeof record.parking_gps === 'string') {
    const parts = record.parking_gps.split(',').map((part: string) => part.trim())
    const [lat, lon] = parts.map(Number)
    if (parts.length === 2 && parts.every(Boolean) && Number.isFinite(lat) && Number.isFinite(lon) &&
        Math.abs(lat) <= 90 && Math.abs(lon) <= 180)
      gps = `${lat}, ${lon}`
  }
  let markerGps = gps
  if (record.id === 'pflnfr4cnfl7xtp') {
    try {
      const point = JSON.parse(record.gpx_waypoint || '[]').find((p: any) => p.seq === 16)
      if (point && typeof point.lat === 'number' && typeof point.lon === 'number' &&
          Number.isFinite(point.lat) && Number.isFinite(point.lon) && Math.abs(point.lat) <= 90 && Math.abs(point.lon) <= 180)
        markerGps = `${point.lat}, ${point.lon}`
    } catch { /* Keep the track start if the designated waypoint is unavailable. */ }
  }
  if (typeof record.spring_gps === 'string') {
    const parts = record.spring_gps.split(',').map((part: string) => part.trim())
    const [lat, lon] = parts.map(Number)
    if (parts.length === 2 && parts.every(Boolean) && Number.isFinite(lat) && Number.isFinite(lon) &&
        Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      markerGps = `${lat}, ${lon}`
      if (!gps || !record.gpx_track) gps = markerGps
    }
  }
  return { ...record, type: '野溪溫泉', gps, marker_gps: markerGps, gpx_waypoints: record.gpx_waypoint || '' }
}
