import { expect, test } from 'vitest'
import { SOURCES } from '../../src/config/sources'
import { createFetchLog } from '../../src/data/fetchLog'
import { loadRows } from '../../src/data/parquetRows'
import { hitTestTile } from '../../src/geo/hitTest'
import { lngLatToTile } from '../../src/geo/tiles'
import { pointFromGeometry } from '../../src/map/skipView'

// Both fixtures are recorded by scripts/record-fixtures.mjs; ?inline gives a data: URL we can fetch.
const parquets = import.meta.glob('../fixtures/*.parquet', { query: '?inline', import: 'default', eager: true }) as Record<string, string>
const tiles = import.meta.glob('../fixtures/*.mvt', { query: '?inline', import: 'default', eager: true }) as Record<string, string>
const load = async (url: string) => new Uint8Array(await (await fetch(url)).arrayBuffer())

// Serves the parquet fixture like a range-capable HTTP server.
async function fakeFetch(_url: unknown, init?: RequestInit): Promise<Response> {
  const data = await load(parquets['../fixtures/adm0_points.parquet']!)
  const total = data.byteLength
  if (init?.method === 'HEAD') return new Response(null, { headers: { 'Content-Length': String(total) } })
  const m = /^bytes=(\d+)-(\d+)$/.exec(new Headers(init?.headers).get('Range') ?? '')
  if (!m) return new Response(data, { status: 200 })
  const start = Number(m[1])
  const end = Math.min(Number(m[2]), total - 1)
  return new Response(data.slice(start, end + 1), { status: 206, headers: { 'Content-Range': `bytes ${start}-${end}/${total}` } })
}

test('ids in the selection (points) file match ids in the polygon tiles', async () => {
  const source = SOURCES['fieldmaps-adm0']!
  const rows = (await loadRows('https://example.com/adm0_points.parquet', source.columns, { log: createFetchLog(), fetchImpl: fakeFetch as typeof fetch })) as Record<string, unknown>[]
  const niger = rows.find((r) => r[source.nameField] === 'Niger')
  expect(niger).toBeDefined()

  const { px, py } = lngLatToTile(12.0, 16.0, 6)
  const bytes = await load(tiles['../fixtures/6-34-29.mvt']!)
  const hit = hitTestTile(bytes, source.tileLayer, px, py, { idField: source.idField, nameField: source.nameField })
  expect(hit?.hitName).toBe('Niger')
  expect(String(niger![source.idField])).toBe(String(hit!.hitId))
})


test('the selection file gives each target a label point (used to fly to a skipped country)', async () => {
  const source = SOURCES['fieldmaps-adm0']!
  const rows = (await loadRows('https://example.com/adm0_points.parquet', source.columns, { log: createFetchLog(), fetchImpl: fakeFetch as typeof fetch })) as Record<string, unknown>[]
  const niger = rows.find((r) => r[source.nameField] === 'Niger')!
  const pt = pointFromGeometry(niger[source.pointField])
  expect(pt).not.toBeNull()
  const [lng, lat] = pt!
  // Niger spans roughly 0..16 E, 11..24 N.
  expect(lng).toBeGreaterThan(0)
  expect(lng).toBeLessThan(16)
  expect(lat).toBeGreaterThan(11)
  expect(lat).toBeLessThan(24)
})
