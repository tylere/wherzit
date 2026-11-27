import { expect, test } from 'vitest'
import { LARGE_COUNTRIES, QUIZZES } from '../../src/config/quizzes'
import { SOURCES } from '../../src/config/sources'
import { createFetchLog } from '../../src/data/fetchLog'
import { loadRows } from '../../src/data/parquetRows'

const parquets = import.meta.glob('../fixtures/*.parquet', { query: '?inline', import: 'default', eager: true }) as Record<string, string>

// Serves the recorded points file like a range-capable HTTP server.
async function fakeFetch(_url: unknown, init?: RequestInit): Promise<Response> {
  const data = new Uint8Array(await (await fetch(parquets['../fixtures/adm0_points.parquet']!)).arrayBuffer())
  const total = data.byteLength
  if (init?.method === 'HEAD') return new Response(null, { headers: { 'Content-Length': String(total) } })
  const m = /^bytes=(\d+)-(\d+)$/.exec(new Headers(init?.headers).get('Range') ?? '')
  if (!m) return new Response(data, { status: 200 })
  const start = Number(m[1])
  const end = Math.min(Number(m[2]), total - 1)
  return new Response(data.slice(start, end + 1), { status: 206, headers: { 'Content-Range': `bytes ${start}-${end}/${total}` } })
}

test('each largest-countries quiz matches exactly its hand-picked names in the dataset', async () => {
  const source = SOURCES['fieldmaps-adm0']!
  const rows = (await loadRows('https://example.com/adm0_points.parquet', source.columns, {
    log: createFetchLog(),
    fetchImpl: fakeFetch as typeof fetch,
  })) as Record<string, unknown>[]

  const regions = Object.keys(LARGE_COUNTRIES)
  expect(regions.sort()).toEqual(['Africa', 'Americas', 'Asia', 'Europe', 'Oceania'])
  for (const region of regions) {
    const names = LARGE_COUNTRIES[region]!
    expect(names).toHaveLength(region === 'Oceania' ? 6 : 15) // Oceania has only 18 states, mostly tiny islands
    const quiz = QUIZZES.find((q) => q.id === `${region.toLowerCase()}-large-${names.length}`)!
    expect(quiz.count).toBe(names.length)
    const matched = rows.filter((r) => quiz.where(r)).map((r) => r[source.nameField])
    expect(matched.sort()).toEqual([...names].sort())
  }
})

test('the Oceania quiz covers all 18 Oceania states', async () => {
  const source = SOURCES['fieldmaps-adm0']!
  const rows = (await loadRows('https://example.com/adm0_points.parquet', source.columns, {
    log: createFetchLog(),
    fetchImpl: fakeFetch as typeof fetch,
  })) as Record<string, unknown>[]
  const quiz = QUIZZES.find((q) => q.id === 'oceania-18')!
  expect(quiz.count).toBe(18)
  expect(rows.filter((r) => quiz.where(r))).toHaveLength(18)
})
