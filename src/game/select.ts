import type { Quiz } from '../config/quizzes'
import { makeRng, shuffle } from './rng'

export function selectTargets<R extends Record<string, unknown>>(
  rows: R[],
  quiz: Quiz,
  seed: string,
  idField: string,
): R[] {
  const sorted = rows
    .filter((r) => quiz.where(r))
    .sort((a, b) => {
      const x = String(a[idField]), y = String(b[idField])
      return x < y ? -1 : x > y ? 1 : 0
    })
  return shuffle(sorted, makeRng(seed)).slice(0, quiz.count)
}
