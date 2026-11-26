import { expect, test } from 'vitest'
import { pointInRings } from '../../src/geo/pip'

const sq = (a: number, b: number) => [{ x: a, y: a }, { x: b, y: a }, { x: b, y: b }, { x: a, y: b }, { x: a, y: a }]

test('inside square', () => {
  expect(pointInRings({ x: 5, y: 5 }, [sq(0, 10)])).toBe(true)
})
test('outside square', () => {
  expect(pointInRings({ x: 15, y: 5 }, [sq(0, 10)])).toBe(false)
})
test('in hole is outside', () => {
  expect(pointInRings({ x: 5, y: 5 }, [sq(0, 10), sq(4, 6)])).toBe(false)
})
test('second part of multipolygon', () => {
  expect(pointInRings({ x: 25, y: 25 }, [sq(0, 10), sq(20, 30)])).toBe(true)
})
