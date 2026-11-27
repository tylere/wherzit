import { expect, test } from 'vitest'
import { nudgeCenter, nudgeFraction } from '../../src/map/nudge'
import type { LngLat } from '../../src/map/skipView'

const close = (a: LngLat, b: LngLat) => {
  expect(a[0]).toBeCloseTo(b[0], 6)
  expect(a[1]).toBeCloseTo(b[1], 6)
}

test('moves halfway along the great circle by default', () => {
  close(nudgeCenter([0, 0], [90, 0]), [45, 0])
  close(nudgeCenter([0, 0], [0, 60]), [0, 30])
})

test('takes the short way across the antimeridian', () => {
  const c = nudgeCenter([170, 0], [-170, 0])
  expect(Math.abs(c[0])).toBeCloseTo(180, 6)
  expect(c[1]).toBeCloseTo(0, 6)
})

test('honours the fraction', () => {
  close(nudgeCenter([0, 0], [80, 0], 0.25), [20, 0])
})

test('already there stays put', () => {
  close(nudgeCenter([12, 16], [12, 16]), [12, 16])
})

test('a Hint press moves a random 5-10% of the way', () => {
  expect(nudgeFraction(() => 0)).toBeCloseTo(0.05, 9)
  expect(nudgeFraction(() => 0.5)).toBeCloseTo(0.075, 9)
  expect(nudgeFraction(() => 0.999999)).toBeLessThan(0.1)
})
