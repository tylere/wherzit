import { expect, test } from 'vitest'
import { isValidSeed, makeRng, newSeed } from '../../src/game/rng'

test('same seed → same sequence', () => {
  const a = makeRng('00c0ffee'), b = makeRng('00c0ffee')
  expect([a(), a(), a()]).toEqual([b(), b(), b()])
})
test('different seeds differ', () => { expect(makeRng('1')()).not.toBe(makeRng('2')()) })
test('sequence is frozen (share links depend on it)', () => {
  const r = makeRng('00c0ffee'); expect([r(), r(), r()]).toMatchInlineSnapshot(`
    [
      0.021141508361324668,
      0.6661099966149777,
      0.7799714196007699,
    ]
  `)
})
test('newSeed is valid', () => { expect(isValidSeed(newSeed())).toBe(true) })
test('newSeed is 8 hex chars', () => { expect(newSeed()).toMatch(/^[0-9a-f]{8}$/) })
test('isValidSeed rejects junk', () => {
  for (const s of ['', 'xyz', '123456789', 'ABC']) expect(isValidSeed(s)).toBe(false)
})
