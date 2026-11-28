import { expect, test } from 'vitest'
import { QUIZZES } from '../../src/config/quizzes'
import { tileZoomFor } from '../../src/geo/tiles'

test('every quiz allows guessing at any zoom, including the whole-globe view', () => {
  for (const q of QUIZZES) expect(q.minGuessZoom).toBe(0)
})

test('the zoomed-out fallback reads a low-zoom tile (z0 at the globe view)', () => {
  expect(tileZoomFor(0.4)).toBe(0)
  expect(tileZoomFor(1.5)).toBe(1)
})

test('offers only the region and world quizzes (no "largest N" quizzes)', () => {
  expect(QUIZZES.map((q) => q.id)).toEqual(['africa-20', 'europe-20', 'asia-20', 'americas-20', 'oceania-18', 'world-20'])
})

test('no quiz is longer than 20 places; the world quiz has 20', () => {
  for (const q of QUIZZES) expect(q.count).toBeLessThanOrEqual(20)
  expect(QUIZZES.find((q) => q.id === 'world-20')?.count).toBe(20)
})
