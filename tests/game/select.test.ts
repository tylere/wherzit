import { expect, test } from 'vitest'
import { selectTargets } from '../../src/game/select'
import type { Quiz } from '../../src/config/quizzes'

const REGIONS = ['Africa', 'Europe', 'Asia']
const rows = Array.from({ length: 30 }, (_, i) => ({
  adm0_id: 'X' + i,
  region1_nm: REGIONS[i % 3],
  status_nm: 'State',
}))
const quiz = (count: number): Quiz => ({
  id: 't', title: 't', sourceId: 's', count, minGuessZoom: 6,
  where: (r) => r.region1_nm === 'Africa' && r.status_nm === 'State',
})

test('filters, then is deterministic for quiz+seed', () => {
  const a = selectTargets(rows, quiz(5), '00c0ffee', 'adm0_id')
  const b = selectTargets(rows, quiz(5), '00c0ffee', 'adm0_id')
  expect(a).toHaveLength(5)
  expect(a.every((r) => r.region1_nm === 'Africa')).toBe(true)
  expect(a).toEqual(b)
})

test('independent of input row order', () => {
  const a = selectTargets(rows, quiz(5), '00c0ffee', 'adm0_id')
  const b = selectTargets([...rows].reverse(), quiz(5), '00c0ffee', 'adm0_id')
  expect(b).toEqual(a)
})

test('fewer matches than count → all matches, no padding', () => {
  const few = rows.filter((r) => r.region1_nm !== 'Africa').concat(rows.slice(0, 9).filter((r) => r.region1_nm === 'Africa'))
  expect(selectTargets(few, quiz(20), '1', 'adm0_id')).toHaveLength(3)
})

test('frozen selection for a fixed seed', () => {
  const ids = selectTargets(rows, quiz(5), '00c0ffee', 'adm0_id').map((r) => r.adm0_id)
  expect(ids).toMatchInlineSnapshot(`
    [
      "X18",
      "X21",
      "X12",
      "X3",
      "X15",
    ]
  `)
})
