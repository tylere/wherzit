import { expect, test } from 'vitest'
import { createFetchLog } from '../../src/data/fetchLog'
import { loadRows } from '../../src/data/parquetRows'

// Recorded by scripts/record-fixtures.mjs; ?inline gives a data: URL we can fetch.
const fixtures = import.meta.glob('../fixtures/*.parquet', { query: '?inline', import: 'default', eager: true }) as Record<string, string>
const bytes = async () => new Uint8Array(await (await fetch(fixtures['../fixtures/adm0_points.parquet']!)).arrayBuffer())

// Serves the fixture like a range-capable HTTP server.
async function fakeFetch(_url: unknown, init?: RequestInit): Promise<Response> {
  const data = await bytes()
  const total = data.byteLength
  if (init?.method === 'HEAD') return new Response(null, { headers: { 'Content-Length': String(total) } })
  const m = /^bytes=(\d+)-(\d+)$/.exec(new Headers(init?.headers).get('Range') ?? '')
  if (!m) return new Response(data, { status: 200 })
  const start = Number(m[1])
  const end = Math.min(Number(m[2]), total - 1)
  return new Response(data.slice(start, end + 1), { status: 206, headers: { 'Content-Range': `bytes ${start}-${end}/${total}` } })
}

test('loadRows reads ZSTD parquet columns', async () => {
  const log = createFetchLog()
  const columns = ['adm0_id', 'adm0_name', 'region1_nm', 'status_nm']
  const rows = await loadRows('https://example.com/adm0_points.parquet', columns, { log, fetchImpl: fakeFetch as typeof fetch })
  expect(rows.length).toBeGreaterThan(300)
  expect(Object.keys(rows[0]!).sort()).toEqual([...columns].sort())
  const entries = log.entries()
  expect(entries.length).toBeGreaterThan(1)
  expect(entries.every((e) => e.purpose === 'select targets' && e.file === 'adm0_points.parquet')).toBe(true)
  expect(entries[0]).toMatchObject({ offset: 0, bytes: 0 }) // the logged HEAD
})
