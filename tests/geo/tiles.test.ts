import { expect, test } from 'vitest'
import { lngLatToTile, tileZoomFor, wrapLng, clampLat } from '../../src/geo/tiles'

test('origin at z1', () => {
  expect(lngLatToTile(0, 0, 1)).toMatchObject({ x: 1, y: 1 })
})
test('wraps world copies', () => {
  expect(lngLatToTile(190, 10, 3)).toEqual(lngLatToTile(-170, 10, 3))
})
test('lng 180 wraps to column 0', () => {
  expect(lngLatToTile(180, 0, 2).x).toBe(0)
})
test('wrapLng range is [-180, 180)', () => {
  expect(wrapLng(180)).toBe(-180)
  expect(wrapLng(-180)).toBe(-180)
  expect(wrapLng(540)).toBe(-180)
  expect(wrapLng(-190)).toBe(170)
})
test('clampLat', () => {
  expect(clampLat(90)).toBeCloseTo(85.0511287798)
  expect(clampLat(-90)).toBeCloseTo(-85.0511287798)
  expect(clampLat(10)).toBe(10)
})
test('clamps poles', () => {
  expect(lngLatToTile(0, 89.9, 4).y).toBe(0)
  expect(lngLatToTile(0, -89.9, 4).y).toBe(15)
})
test('fractions within tile', () => {
  const t = lngLatToTile(0, 0, 1)
  expect(t.px).toBeCloseTo(0)
  expect(t.py).toBeCloseTo(0)
  const u = lngLatToTile(-90, 0, 1)
  expect(u.x).toBe(0)
  expect(u.px).toBeCloseTo(0.5)
})
test('tileZoomFor', () => {
  expect(tileZoomFor(7.9)).toBe(7)
  expect(tileZoomFor(15.2)).toBe(12)
  expect(tileZoomFor(15.2, 8)).toBe(8)
})
