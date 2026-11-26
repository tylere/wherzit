// Records real vector tiles and a small parquet file from the remote data as test fixtures.
// Usage: node scripts/record-fixtures.mjs
import { writeFile } from 'node:fs/promises'
import { PMTiles } from 'pmtiles'

const BASE = 'https://data.source.coop/fieldmaps/international/cc0/disaggregated/'
const PMTILES_URL = `${BASE}adm0-polygons/adm0_polygons.pmtiles`
const PARQUET_URL = `${BASE}adm0-points/adm0_points.parquet`
const TILES = [
  [6, 34, 29],
  [6, 32, 30],
]

const pm = new PMTiles(PMTILES_URL)
for (const [z, x, y] of TILES) {
  const res = await pm.getZxy(z, x, y)
  if (!res) throw new Error(`tile ${z}/${x}/${y} not found`)
  const out = new URL(`../tests/fixtures/${z}-${x}-${y}.mvt`, import.meta.url)
  await writeFile(out, new Uint8Array(res.data))
  console.log(`wrote ${z}-${x}-${y}.mvt (${res.data.byteLength} bytes)`)
}

const pqRes = await fetch(PARQUET_URL)
if (!pqRes.ok) throw new Error(`parquet download failed: ${pqRes.status}`)
const pq = new Uint8Array(await pqRes.arrayBuffer())
await writeFile(new URL('../tests/fixtures/adm0_points.parquet', import.meta.url), pq)
console.log(`wrote adm0_points.parquet (${pq.byteLength} bytes)`)
