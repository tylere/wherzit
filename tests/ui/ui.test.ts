import { describe, expect, test } from 'vitest'
import { formatBytes, summarize } from '../../src/ui/hoodFormat'
import { hintsLine, plural } from '../../src/ui/results'

const e = (file: string, bytes: number, fileSize: number | null) => ({ purpose: 'p', file, offset: 0, bytes, fileSize, ms: 1 })

describe('formatBytes', () => {
  test('units', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(999)).toBe('999 B')
    expect(formatBytes(1200)).toBe('1.2 KB')
    expect(formatBytes(3_400_000)).toBe('3.4 MB')
    expect(formatBytes(758_900_000)).toBe('758.9 MB')
    expect(formatBytes(2_100_000_000)).toBe('2.1 GB')
  })
})

describe('summarize', () => {
  test('counts requests, bytes, and each file once at its largest known size', () => {
    const s = summarize([e('a', 100, 1000), e('a', 50, 1000), e('b', 10, null), e('b', 5, 400), e('c', 1, null)])
    expect(s).toEqual({ requests: 5, fetched: 166, filesTotal: 1400 })
  })
  test('empty', () => {
    expect(summarize([])).toEqual({ requests: 0, fetched: 0, filesTotal: 0 })
  })
})

describe('hintsLine', () => {
  test('copy', () => {
    expect(hintsLine('')).toBeNull()
    expect(hintsLine('b')).toBe('with borders')
    expect(hintsLine('l')).toBe('with labels')
    expect(hintsLine('bl')).toBe('with borders and labels')
  })
})

describe('plural', () => {
  test('spells misses and skips correctly', () => {
    expect(plural(1, 'miss', 'misses')).toBe('1 miss')
    expect(plural(0, 'miss', 'misses')).toBe('0 misses')
    expect(plural(2, 'miss', 'misses')).toBe('2 misses')
    expect(plural(2, 'skip', 'skips')).toBe('2 skips')
  })
})
