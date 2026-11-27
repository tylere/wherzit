import type { Entry } from '../data/fetchLog'

const UNITS = ['KB', 'MB', 'GB', 'TB']

/** 1000-based units, one decimal above bytes. */
export function formatBytes(n: number): string {
  if (n < 1000) return `${n} B`
  let v = n
  let i = -1
  do {
    v /= 1000
    i++
  } while (v >= 999.95 && i < UNITS.length - 1)
  return `${v.toFixed(1)} ${UNITS[i]}`
}

/** Distinct files count once, at the largest known size. */
export function summarize(entries: Entry[]): { requests: number; fetched: number; filesTotal: number } {
  const sizes = new Map<string, number>()
  let fetched = 0
  for (const e of entries) {
    fetched += e.bytes
    if (e.fileSize !== null) sizes.set(e.file, Math.max(sizes.get(e.file) ?? 0, e.fileSize))
  }
  let filesTotal = 0
  for (const v of sizes.values()) filesTotal += v
  return { requests: entries.length, fetched, filesTotal }
}
