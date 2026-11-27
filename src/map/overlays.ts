import type { GeoJSONSource, Map as MlMap } from 'maplibre-gl'
import { SOURCES } from '../config/sources'
import { idFilter } from './style'

// Id field is shared by every configured source (all quizzes read adm0_id from the same tiles).
const idField = () => Object.values(SOURCES)[0]!.idField

const filterFor = (ids: string[]) => idFilter(idField(), ids)

export function setHintLayer(map: MlMap, hint: 'b' | 'l', on: boolean): void {
  map.setLayoutProperty(hint === 'b' ? 'hint-borders' : 'hint-labels', 'visibility', on ? 'visible' : 'none')
}

export function setFound(map: MlMap, ids: string[]): void {
  map.setFilter('found', filterFor(ids))
}

let foundFillTimer: ReturnType<typeof setTimeout> | undefined

/** Fill the just-found place briefly (a permanent fill is distracting while flying around); null clears it now. */
export function flashFound(map: MlMap, id: string | null, ms = 10_000): void {
  clearTimeout(foundFillTimer)
  map.setFilter('found-fill', filterFor(id === null ? [] : [id]))
  if (id !== null) foundFillTimer = setTimeout(() => map.setFilter('found-fill', filterFor([])), ms)
}

let wrongTimers: ReturnType<typeof setTimeout>[] = []

/** Show the place a wrong guess hit, fade it out over the last `fadeMs`, then clear it. */
export function flashWrong(map: MlMap, id: string, ms = 10_000, fadeMs = 1_000): void {
  for (const t of wrongTimers) clearTimeout(t)
  const opacity = (fill: number, line: number, duration: number) => {
    map.setPaintProperty('wrong-fill', 'fill-opacity-transition', { duration, delay: 0 })
    map.setPaintProperty('wrong', 'line-opacity-transition', { duration, delay: 0 })
    map.setPaintProperty('wrong-fill', 'fill-opacity', fill)
    map.setPaintProperty('wrong', 'line-opacity', line)
  }
  const show = (ids: string[]) => {
    map.setFilter('wrong-fill', filterFor(ids))
    map.setFilter('wrong', filterFor(ids))
  }
  opacity(0.35, 1, 0)
  show([id])
  wrongTimers = [setTimeout(() => opacity(0, 0, fadeMs), ms - fadeMs), setTimeout(() => show([]), ms)]
}

let revealTimer: ReturnType<typeof setTimeout> | undefined

export function flashReveal(map: MlMap, id: string, ms = 15_000): void {
  clearTimeout(revealTimer)
  map.setFilter('reveal', filterFor([id]))
  revealTimer = setTimeout(() => map.setFilter('reveal', filterFor([])), ms)
}

export function setGuessMarkers(map: MlMap, guesses: { lng: number; lat: number; correct: boolean }[]): void {
  const src = map.getSource('guesses') as GeoJSONSource
  src.setData({
    type: 'FeatureCollection',
    features: guesses.map((g) => ({
      type: 'Feature',
      properties: { correct: g.correct },
      geometry: { type: 'Point', coordinates: [g.lng, g.lat] },
    })),
  })
}
