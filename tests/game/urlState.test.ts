import { expect, test } from 'vitest'
import { decodeHash, encodeHash } from '../../src/game/urlState'

test('challenge round-trip', () => {
  const h = encodeHash({ quiz: 'africa-20', seed: '8f3a' })
  expect(h).toBe('#v=1&quiz=africa-20&seed=8f3a')
  expect(decodeHash(h)).toEqual({ kind: 'challenge', quiz: 'africa-20', seed: '8f3a' })
})

test('result round-trip', () => {
  const s = { quiz: 'africa-20', seed: '8f3a', t: 192.4, miss: 3, skip: 0, hints: 'b' }
  expect(encodeHash(s)).toBe('#v=1&quiz=africa-20&seed=8f3a&t=192.4&miss=3&skip=0&hints=b')
  expect(decodeHash(encodeHash(s))).toEqual({ kind: 'result', ...s })
})

test('result with no hints omits hints and decodes to empty string', () => {
  const s = { quiz: 'africa-20', seed: '8f3a', t: 10, miss: 0, skip: 0, hints: '' }
  expect(encodeHash(s)).toBe('#v=1&quiz=africa-20&seed=8f3a&t=10.0&miss=0&skip=0')
  expect(decodeHash(encodeHash(s))).toEqual({ kind: 'result', ...s })
})

test('hash without leading # decodes', () => {
  expect(decodeHash('v=1&quiz=africa-20&seed=8f3a').kind).toBe('challenge')
})

test('empty hash → none', () => {
  expect(decodeHash('')).toEqual({ kind: 'none' })
  expect(decodeHash('#')).toEqual({ kind: 'none' })
})

test.each([
  '#quiz=africa-20&seed=8f3a',
  '#v=2&quiz=africa-20&seed=8f3a',
  '#v=1&quiz=nope&seed=8f3a',
  '#v=1&quiz=africa-20&seed=zz',
  '#v=1&quiz=africa-20&seed=8f3a&t=-5&miss=0&skip=0',
  '#v=1&quiz=africa-20&seed=8f3a&t=NaN&miss=0&skip=0',
  '#v=1&quiz=africa-20&seed=8f3a&t=10&miss=1.5&skip=0',
  '#v=1&quiz=africa-20&seed=8f3a&t=10&miss=0&skip=0&hints=x',
  '#v=1&quiz=africa-20&seed=8f3a&t=10',
  '#v=1&quiz=africa-20&seed=8f3a&t=&miss=0&skip=0',
  '#v=1&quiz=africa-20&seed=8f3a&t=10&miss=-1&skip=0',
  '#v=1&quiz=africa-20&seed=8f3a&t=Infinity&miss=0&skip=0',
  '#%E0%A4%A',
  'garbage',
])('invalid: %s', (h) => {
  expect(decodeHash(h).kind).toBe('invalid')
})

test('Hint uses round-trip as nudge=, omitted when none', () => {
  const s = { quiz: 'africa-20', seed: '8f3a', t: 10, miss: 0, skip: 0, hints: '', nudge: 2 }
  expect(encodeHash(s)).toBe('#v=1&quiz=africa-20&seed=8f3a&t=10.0&miss=0&skip=0&nudge=2')
  expect(decodeHash(encodeHash(s))).toEqual({ kind: 'result', ...s })
  expect(encodeHash({ ...s, nudge: 0 })).not.toContain('nudge')
})

test('a bad nudge count is invalid', () => {
  expect(decodeHash('#v=1&quiz=africa-20&seed=8f3a&t=10.0&miss=0&skip=0&nudge=x').kind).toBe('invalid')
  expect(decodeHash('#v=1&quiz=africa-20&seed=8f3a&t=10.0&miss=0&skip=0&nudge=-1').kind).toBe('invalid')
})
