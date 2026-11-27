const BASE = 'https://data.source.coop/fieldmaps/international/cc0/disaggregated/'

export type Source = {
  id: string
  title: string
  attribution: string
  parquetUrl: string
  pmtilesUrl: string
  tileLayer: string
  tileMaxZoom: number
  idField: string
  nameField: string
  /** GeoParquet point column in the selection file (label point, used to show a skipped place). */
  pointField: string
  columns: string[]
  geometryKind: 'polygon'
  selectionNote?: string
}

// Selection-read measurement (pnpm test:live, polygons file, columns adm0_id/adm0_name/region1_nm/status_nm):
// 341 requests, 888,006 bytes (0.89 MB), 5.19 s wall. Rule: > 3 s or > 5 MB -> select from the points file.
// adm0_id is unique among status_nm === 'State' rows (205 of 205), so idField stays adm0_id.
export const SOURCES: Record<string, Source> = {
  'fieldmaps-adm0': {
    id: 'fieldmaps-adm0',
    title: 'Countries (FieldMaps ADM0)',
    attribution: 'U.S. Department of State, FieldMaps',
    parquetUrl: `${BASE}adm0-points/adm0_points.parquet`,
    pmtilesUrl: `${BASE}adm0-polygons/adm0_polygons.pmtiles`,
    tileLayer: 'adm0_polygons',
    tileMaxZoom: 12,
    idField: 'adm0_id',
    nameField: 'adm0_name',
    pointField: 'geometry',
    columns: ['adm0_id', 'adm0_name', 'region1_nm', 'status_nm', 'geometry'],
    geometryKind: 'polygon',
    selectionNote:
      'Reading the 23 KB label-points file: same ids and attributes; the 760 MB polygon file needs 341 requests / 0.89 MB just for these columns.',
  },
}
