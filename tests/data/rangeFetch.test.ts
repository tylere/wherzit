import { expect, test } from 'vitest'
import { createFetchLog } from '../../src/data/fetchLog'
import { parseContentRange, rangeFetch } from '../../src/data/rangeFetch'

test('parseContentRange', () => {
  expect(parseContentRange('bytes 0-1023/758936917')).toEqual({ start: 0, end: 1023, total: 758936917 })
  expect(parseContentRange('bytes 0-9/*')).toEqual({ start: 0, end: 9, total: null })
  expect(parseContentRange(null)).toBeNull()
})

test('rangeFetch sends Range and logs bytes + file size', async () => {
  const log = createFetchLog()
  let range: string | null = null
  const fetchImpl = (async (_url: unknown, init?: RequestInit) => {
    range = new Headers(init?.headers).get('Range')
    return new Response(new Uint8Array(10), { status: 206, headers: { 'Content-Range': 'bytes 100-109/5000' } })
  }) as typeof fetch
  const buf = await rangeFetch('https://example.com/a/x.parquet', 100, 10, { log, purpose: 'p', fetchImpl })
  expect(buf.byteLength).toBe(10)
  expect(range).toBe('bytes=100-109')
  expect(log.entries()).toHaveLength(1)
  expect(log.entries()[0]).toMatchObject({ file: 'x.parquet', offset: 100, bytes: 10, fileSize: 5000, purpose: 'p' })
  expect(log.entries()[0]!.ms).toBeGreaterThanOrEqual(0)
})

test('rangeFetch rejects a 200 (server ignored Range), cancels the body and logs nothing', async () => {
  const log = createFetchLog()
  let cancelled = false
  const body = new ReadableStream({ cancel() { cancelled = true } })
  const fetchImpl = (async () => new Response(body, { status: 200 })) as typeof fetch
  await expect(rangeFetch('https://example.com/x.parquet', 0, 10, { log, purpose: 'p', fetchImpl })).rejects.toThrow(/200/)
  expect(log.entries()).toEqual([])
  expect(cancelled).toBe(true)
})

test('rangeFetch throws on 500 and logs nothing as success', async () => {
  const log = createFetchLog()
  const fetchImpl = (async () => new Response('boom', { status: 500 })) as typeof fetch
  await expect(rangeFetch('https://example.com/x.parquet', 0, 10, { log, purpose: 'p', fetchImpl })).rejects.toThrow(/500/)
  expect(log.entries()).toEqual([])
})
