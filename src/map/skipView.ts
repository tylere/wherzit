import type { Map as MlMap } from 'maplibre-gl'
import { idFilter } from './style'

export type LngLat = [number, number]
type Bounds = [LngLat, LngLat]

/** A GeoJSON Point (as hyparquet decodes GeoParquet geometry) → [lng, lat]. */
export function pointFromGeometry(g: unknown): LngLat | null {
  const geom = g as { type?: unknown; coordinates?: unknown } | null
  if (!geom || geom.type !== 'Point' || !Array.isArray(geom.coordinates)) return null
  const [lng, lat] = geom.coordinates
  return typeof lng === 'number' && typeof lat === 'number' ? [lng, lat] : null
}

/**
 * Union bbox of a feature's pieces (vector tiles split a country across tiles). null when there is nothing,
 * or when pieces straddle the antimeridian: fitBounds would then zoom out across the whole globe.
 */
export function featureBounds(geoms: { type: string; coordinates: unknown }[]): Bounds | null {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity
  const visit = (c: unknown): void => {
    if (!Array.isArray(c)) return
    if (typeof c[0] === 'number' && typeof c[1] === 'number') {
      w = Math.min(w, c[0]); e = Math.max(e, c[0]); s = Math.min(s, c[1]); n = Math.max(n, c[1])
      return
    }
    for (const x of c) visit(x)
  }
  for (const g of geoms) visit(g.coordinates)
  if (!Number.isFinite(w) || e - w > 180) return null
  return [[w, s], [e, n]]
}

/**
 * Show a skipped country: fly to its label point, then (once the tiles there are loaded) fit the view to
 * the outline the map has loaded for it.
 */
export function showSkipped(
  map: MlMap,
  opts: { id: string; point: LngLat | null; tileLayer: string; idField: string },
): void {
  if (!opts.point) return
  map.flyTo({ center: opts.point, zoom: Math.min(map.getZoom(), 4), duration: 1200 })
  map.once('idle', () => {
    const feats = map.querySourceFeatures('quiz', {
      sourceLayer: opts.tileLayer,
      filter: idFilter(opts.idField, [opts.id]),
    })
    const bounds = featureBounds(feats.map((f) => f.geometry as { type: string; coordinates: unknown }))
    if (bounds) map.fitBounds(bounds, { padding: 60, maxZoom: 8, duration: 1000 })
  })
}
