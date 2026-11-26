const MAX_LAT = 85.0511287798

/** Wrap longitude into [-180, 180). */
export function wrapLng(lng: number): number {
  return ((((lng + 180) % 360) + 360) % 360) - 180
}

export function clampLat(lat: number): number {
  return Math.max(-MAX_LAT, Math.min(MAX_LAT, lat))
}

export function tileZoomFor(mapZoom: number, maxZoom = 12): number {
  return Math.min(Math.floor(mapZoom), maxZoom)
}

/** Web Mercator tile indices plus the point's position within the tile as fractions in [0,1). */
export function lngLatToTile(lng: number, lat: number, z: number): { x: number; y: number; px: number; py: number } {
  const n = 2 ** z
  const latRad = (clampLat(lat) * Math.PI) / 180
  const fx = ((wrapLng(lng) + 180) / 360) * n
  const fy = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  const x = Math.min(n - 1, Math.floor(fx))
  const y = Math.min(n - 1, Math.max(0, Math.floor(fy)))
  return { x, y, px: fx - x, py: fy - y }
}
