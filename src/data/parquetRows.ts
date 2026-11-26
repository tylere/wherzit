import { parquetReadObjects, type AsyncBuffer } from 'hyparquet'
import { decompress } from 'fzstd'
import type { FetchLog } from './fetchLog'
import { fileName, rangeFetch } from './rangeFetch'

export async function loadRows(
  url: string,
  columns: string[],
  opts: { log: FetchLog; purpose?: string; fetchImpl?: typeof fetch },
): Promise<object[]> {
  const { log, purpose = 'select targets', fetchImpl = fetch } = opts

  const t0 = performance.now()
  const head = await fetchImpl(url, { method: 'HEAD' })
  if (!head.ok) throw new Error(`HEAD failed: ${head.status} ${url}`)
  const byteLength = Number(head.headers.get('Content-Length'))
  if (!Number.isFinite(byteLength) || byteLength <= 0) throw new Error(`No Content-Length for ${url}`)
  log.add({ purpose, file: fileName(url), offset: 0, bytes: 0, fileSize: byteLength, ms: performance.now() - t0 })

  const file: AsyncBuffer = {
    byteLength,
    slice: (start, end = byteLength) => rangeFetch(url, start, end - start, { log, purpose, fetchImpl }),
  }
  return parquetReadObjects({ file, columns, compressors: { ZSTD: (input) => decompress(input) } })
}
