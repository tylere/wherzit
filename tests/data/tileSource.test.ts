import { expect, test } from 'vitest'
import { createFetchLog } from '../../src/data/fetchLog'
import { createLoggedTileSource } from '../../src/data/tileSource'

const fakeFetch = (async () =>
  new Response(new Uint8Array(4), { status: 206, headers: { 'Content-Range': 'bytes 0-3/100' } })) as typeof fetch

test('logs reads under the given purpose (the map and the guess fallback share one reader)', async () => {
  const log = createFetchLog()
  const src = createLoggedTileSource('https://x/a.pmtiles', { log, purpose: 'quiz tiles', fetchImpl: fakeFetch })
  await src.getBytes(0, 4)
  expect(log.entries()[0]).toMatchObject({ purpose: 'quiz tiles', file: 'a.pmtiles', bytes: 4, fileSize: 100 })
})
