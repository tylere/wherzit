import { expect, test } from 'vitest'
import { SOURCES } from '../../src/config/sources'
import { createFetchLog } from '../../src/data/fetchLog'
import { loadRows } from '../../src/data/parquetRows'

const src = SOURCES['fieldmaps-adm0']!

test('measure selection read cost against the live polygons file', async () => {
  const log = createFetchLog()
  const polygonsUrl = src.parquetUrl.replace('adm0-points/adm0_points', 'adm0-polygons/adm0_polygons')
  const t0 = performance.now()
  await loadRows(polygonsUrl, src.columns, { log })
  const ms = performance.now() - t0
  const entries = log.entries()
  const bytes = entries.reduce((n, e) => n + e.bytes, 0)
  console.log(`MEASURE polygons: requests=${entries.length} bytes=${bytes} (${(bytes / 1e6).toFixed(2)} MB) wall=${(ms / 1000).toFixed(2)} s`)
}, 120_000)

test('adm0_id is unique among State rows', async () => {
  const rows = (await loadRows(src.parquetUrl, src.columns, { log: createFetchLog() })) as Record<string, unknown>[]
  const ids = rows.filter((r) => r.status_nm === 'State').map((r) => r[src.idField])
  console.log(`MEASURE states=${ids.length} unique=${new Set(ids).size}`)
  expect(ids.length).toBeGreaterThan(0)
  expect(new Set(ids).size).toBe(ids.length)
}, 120_000)
