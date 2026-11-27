import type { GeoJSONSource, Map as MlMap } from 'maplibre-gl'
import { SOURCES } from '../config/sources'

// Id field is shared by every configured source (all quizzes read adm0_id from the same tiles).
const idField = () => Object.values(SOURCES)[0]!.idField

const idFilter = (ids: string[]) => ['in', ['get', idField()], ['literal', ids]] as never

export function setHintLayer(map: MlMap, hint: 'b' | 'l', on: boolean): void {
  map.setLayoutProperty(hint === 'b' ? 'hint-borders' : 'hint-labels', 'visibility', on ? 'visible' : 'none')
}

export function setFound(map: MlMap, ids: string[]): void {
  map.setFilter('found', idFilter(ids))
}

let revealTimer: ReturnType<typeof setTimeout> | undefined

export function flashReveal(map: MlMap, id: string, ms = 2500): void {
  clearTimeout(revealTimer)
  map.setFilter('reveal', idFilter([id]))
  revealTimer = setTimeout(() => map.setFilter('reveal', idFilter([])), ms)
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
