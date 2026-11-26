import type { FetchLog } from './fetchLog'

export function parseContentRange(h: string | null): { start: number; end: number; total: number | null } | null {
  const m = h ? /^bytes (\d+)-(\d+)\/(\d+|\*)$/.exec(h) : null
  if (!m) return null
  return { start: Number(m[1]), end: Number(m[2]), total: m[3] === '*' ? null : Number(m[3]) }
}

export const fileName = (url: string): string => new URL(url, 'http://localhost').pathname.split('/').pop() ?? url

export async function rangeFetch(
  url: string,
  offset: number,
  length: number,
  opts: { log: FetchLog; purpose: string; fetchImpl?: typeof fetch; signal?: AbortSignal },
): Promise<ArrayBuffer> {
  const { log, purpose, fetchImpl = fetch, signal } = opts
  const t0 = performance.now()
  const res = await fetchImpl(url, { headers: { Range: `bytes=${offset}-${offset + length - 1}` }, signal })
  if (res.status !== 206) {
    await res.body?.cancel() // a 200 means Range was ignored; don't download the whole file
    throw new Error(`Range request failed: expected 206, got ${res.status} ${url}`)
  }
  const data = await res.arrayBuffer()
  const range = parseContentRange(res.headers.get('Content-Range'))
  log.add({ purpose, file: fileName(url), offset, bytes: data.byteLength, fileSize: range?.total ?? null, ms: performance.now() - t0 })
  return data
}
