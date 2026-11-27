import type { StyleSpecification } from 'maplibre-gl'
import type { Source } from '../config/sources'

// to-string tolerates a numeric id in the tiles vs string ids in the quiz.
export const idFilter = (idField: string, ids: string[]) =>
  ['in', ['to-string', ['get', idField]], ['literal', ids]] as never

export function buildStyle(source: Source): StyleSpecification {
  const filter = () => idFilter(source.idField, [])
  return {
    version: 8,
    projection: { type: 'globe' },
    sources: {
      satellite: {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Esri, Maxar, Earthstar Geographics',
      },
      'terrain-dem': {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 15,
        encoding: 'terrarium',
        attribution: 'AWS Terrain Tiles (Mapzen/Nextzen), USGS, NASA',
      },
      openmaptiles: {
        type: 'vector',
        url: 'https://tiles.openfreemap.org/planet',
        attribution: '© OpenStreetMap contributors (OpenFreeMap)',
      },
      quiz: { type: 'vector', url: `pmtiles://${source.pmtilesUrl}`, attribution: source.attribution },
      guesses: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': '#0b1d2e' } },
      { id: 'satellite', type: 'raster', source: 'satellite' },
      // Invisible but rendered, so queryRenderedFeatures can resolve most guesses from loaded tiles.
      {
        id: 'hit-area',
        type: 'fill',
        source: 'quiz',
        'source-layer': source.tileLayer,
        paint: { 'fill-opacity': 0 },
      },
      {
        id: 'hint-borders',
        type: 'line',
        source: 'quiz',
        'source-layer': source.tileLayer,
        layout: { visibility: 'none' },
        paint: { 'line-color': '#ffffff', 'line-width': 1.2, 'line-opacity': 0.85 },
      },
      // Wrong guesses: outlined for the rest of the run, filled briefly (flashWrong). Under found, so a
      // country guessed wrongly and later found shows green.
      {
        id: 'wrong-fill',
        type: 'fill',
        source: 'quiz',
        'source-layer': source.tileLayer,
        filter: filter(),
        paint: { 'fill-color': '#ff4d4d', 'fill-opacity': 0.35 },
      },
      {
        id: 'wrong',
        type: 'line',
        source: 'quiz',
        'source-layer': source.tileLayer,
        filter: filter(),
        paint: { 'line-color': '#ff4d4d', 'line-width': 2.5 },
      },
      // Filled, so a found place still shows when zoomed in past its borders.
      {
        id: 'found-fill',
        type: 'fill',
        source: 'quiz',
        'source-layer': source.tileLayer,
        filter: filter(),
        paint: { 'fill-color': '#3ddc84', 'fill-opacity': 0.35 },
      },
      {
        id: 'found',
        type: 'line',
        source: 'quiz',
        'source-layer': source.tileLayer,
        filter: filter(),
        paint: { 'line-color': '#3ddc84', 'line-width': 2.5 },
      },
      {
        id: 'reveal',
        type: 'line',
        source: 'quiz',
        'source-layer': source.tileLayer,
        filter: filter(),
        paint: { 'line-color': '#ffb020', 'line-width': 4 },
      },
      {
        id: 'guesses',
        type: 'circle',
        source: 'guesses',
        paint: {
          'circle-radius': 6,
          'circle-color': ['case', ['get', 'correct'], '#3ddc84', '#ff4d4d'],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2,
        },
      },
      {
        id: 'hint-labels',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'place',
        filter: ['in', ['get', 'class'], ['literal', ['country', 'city']]],
        layout: {
          visibility: 'none',
          'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': 14,
        },
        paint: { 'text-color': '#ffffff', 'text-halo-color': '#000000', 'text-halo-width': 1.5 },
      },
    ],
  }
}
