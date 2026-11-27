import type { GuessResult } from './hitTest'

type Fields = { idField: string; nameField: string }

/**
 * Resolve a guess from polygons the map has already rendered (queryRenderedFeatures on the invisible
 * `hit-area` layer), so most guesses need no network request.
 * - a feature under the point → hit
 * - none, and every tile in view is loaded → open water
 * - none while tiles are still loading, or a feature without an id → null: the caller falls back to
 *   fetching the tile (checkGuess)
 */
export function renderedHit(
  features: { properties?: Record<string, unknown> | null }[],
  fields: Fields,
  tilesLoaded: boolean,
): Exclude<GuessResult, { status: 'error' }> | null {
  const f = features[0]
  if (!f) return tilesLoaded ? { status: 'water' } : null
  const id = f.properties?.[fields.idField]
  if (id === undefined || id === null) return null
  return { status: 'hit', hitId: String(id), hitName: String(f.properties?.[fields.nameField] ?? '') }
}
