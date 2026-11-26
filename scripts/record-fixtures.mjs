// Records real vector tiles from the remote PMTiles archive as test fixtures.
// Usage: node scripts/record-fixtures.mjs
import { writeFile } from 'node:fs/promises'
import { PMTiles } from 'pmtiles'

const PMTILES_URL = 'https://data.source.coop/fieldmaps/international/cc0/disaggregated/adm0-polygons/adm0_polygons.pmtiles'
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
