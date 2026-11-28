import type { Source } from '../config/sources'

const file = (url: string) => url.split('/').pop()

/** Collapsed "About" panel: the datasets, formats and geospatial libraries behind the game. */
export function createAboutPanel(source: Source): HTMLElement {
  const root = document.createElement('details')
  root.className = 'wz-about'
  // Static copy; the only interpolated values come from the app's own source config.
  root.innerHTML = `
    <summary>About</summary>
    <p><a href="https://github.com/tylere/wherzit" target="_blank" rel="noopener">Wherzit?</a> is static files only: every dataset is read straight from cloud storage in your browser
      with HTTP range requests (no server, no database). See "Under the hood" for the live reads.</p>
    <h3>Datasets</h3>
    <ul>
      <li><b>Countries</b>: <a href="https://source.coop/fieldmaps/international" target="_blank" rel="noopener">FieldMaps
        international boundaries</a> (${source.attribution}; CC0), on Source Cooperative.
        <code>${file(source.parquetUrl)}</code> picks each quiz's countries;
        <code>${file(source.pmtilesUrl)}</code> draws the outlines and checks guesses.</li>
      <li><b>Imagery</b>: Esri World Imagery (Esri, Maxar, Earthstar Geographics).</li>
      <li><b>Terrain</b>: AWS Terrain Tiles (Mapzen/Nextzen, USGS, NASA).</li>
      <li><b>Labels</b>: OpenStreetMap contributors, via OpenFreeMap.</li>
    </ul>
    <h3>Formats</h3>
    <ul>
      <li><b>GeoParquet</b> (ZSTD-compressed): columns and row groups read on demand.</li>
      <li><b>PMTiles</b>: a single-file archive of vector tiles (MVT), fetched tile by tile.</li>
      <li>Raster XYZ tiles: PNG/JPEG imagery and Terrarium-encoded elevation.</li>
    </ul>
    <h3>Libraries</h3>
    <ul>
      <li><a href="https://maplibre.org" target="_blank" rel="noopener">MapLibre GL JS</a>: 3D globe, terrain,
        rendering, and instant guess checks from the drawn tiles.</li>
      <li><a href="https://github.com/protomaps/PMTiles" target="_blank" rel="noopener">pmtiles</a>: range reads
        of the tile archive.</li>
      <li><a href="https://github.com/hyparam/hyparquet" target="_blank" rel="noopener">hyparquet</a> with
        fzstd: Parquet reading and ZSTD decompression in the browser.</li>
      <li>@mapbox/vector-tile with pbf: decoding a tile for the point-in-polygon fallback.</li>
    </ul>`
  return root
}
