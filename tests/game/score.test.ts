import { expect, test } from 'vitest'
import { computeScore, formatSeconds } from '../../src/game/score'

test('score', () => {
  expect(computeScore({ t: 192.4, miss: 3, skip: 1 })).toBe(282.4)
})

test('score rounds away floating error', () => {
  expect(computeScore({ t: 0.1, miss: 0, skip: 0 })).toBe(0.1)
  expect(computeScore({ t: 0.7, miss: 0, skip: 0 }) + 0).toBe(0.7)
})

test('formatSeconds', () => {
  expect(formatSeconds(192.4)).toBe('3:12.4')
  expect(formatSeconds(5)).toBe('0:05.0')
})

test('each Hint (nudge) costs 5 s; absent means none', () => {
  expect(computeScore({ t: 100, miss: 0, skip: 0, nudge: 3 })).toBe(115)
  expect(computeScore({ t: 100, miss: 0, skip: 0 })).toBe(100)
})
