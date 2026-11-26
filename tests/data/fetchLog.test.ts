import { expect, test, vi } from 'vitest'
import { createFetchLog, type Entry } from '../../src/data/fetchLog'

const entry: Entry = { purpose: 'p', file: 'x.parquet', offset: 0, bytes: 1, fileSize: 2, ms: 3 }

test('fetchLog notifies subscribers and unsubscribes', () => {
  const log = createFetchLog()
  const fn = vi.fn()
  const off = log.subscribe(fn)
  log.add(entry)
  expect(fn).toHaveBeenCalledTimes(1)
  expect(fn).toHaveBeenCalledWith(entry)
  expect(log.entries()).toEqual([entry])
  off()
  log.add(entry)
  expect(fn).toHaveBeenCalledTimes(1)
  expect(log.entries()).toHaveLength(2)
})
