import { VectorTile } from '@mapbox/vector-tile'
import { PbfReader } from 'pbf'
import { pointInRings } from './pip'
import { lngLatToTile, tileZoomFor } from './tiles'

export type HitSource = { tileLayer: string; tileMaxZoom: number; idField: string; nameField: string }

export type GuessResult =
  | { status: 'hit'; hitId: string; hitName: string }
  | { status: 'water' }
  | { status: 'error'; error: unknown }

/** Find the polygon feature containing (px, py), given as fractions of the tile. */
export function hitTestTile(
  bytes: ArrayBuffer | Uint8Array,
  layer: string,
  px: number,
  py: number,
  fields: { idField: string; nameField: string },
): { hitId: string; hitName: string } | null {
  const l = new VectorTile(new PbfReader(bytes)).layers[layer]
  if (!l) return null
  const pt = { x: px * l.extent, y: py * l.extent }
  for (let i = 0; i < l.length; i++) {
    const f = l.feature(i)
    if (f.type !== 3) continue
    if (pointInRings(pt, f.loadGeometry())) {
      return { hitId: String(f.properties[fields.idField]), hitName: String(f.properties[fields.nameField]) }
    }
  }
  return null
}

export async function checkGuess(args: {
  lng: number
  lat: number
  mapZoom: number
  source: HitSource
  getTile: (z: number, x: number, y: number) => Promise<ArrayBuffer | Uint8Array | undefined>
}): Promise<GuessResult> {
  const { lng, lat, mapZoom, source, getTile } = args
  try {
    const z = tileZoomFor(mapZoom, source.tileMaxZoom)
    const { x, y, px, py } = lngLatToTile(lng, lat, z)
    const bytes = await getTile(z, x, y)
    if (!bytes) return { status: 'water' }
    const hit = hitTestTile(bytes, source.tileLayer, px, py, source)
    return hit ? { status: 'hit', ...hit } : { status: 'water' }
  } catch (error) {
    return { status: 'error', error }
  }
}
