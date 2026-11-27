import { getQuiz } from '../config/quizzes'
import { isValidSeed } from './rng'
import { URL_VERSION } from './score'

export interface ChallengeState {
  quiz: string
  seed: string
}

export interface ResultState extends ChallengeState {
  t: number
  miss: number
  skip: number
  hints: string
  /** Hint-button presses; absent means none */
  nudge?: number
}

export type DecodedHash =
  | { kind: 'none' }
  | ({ kind: 'challenge' } & ChallengeState)
  | ({ kind: 'result' } & ResultState)
  | { kind: 'invalid'; reason: string }

const HINTS = new Set(['', 'b', 'l', 'bl'])

export function encodeHash(state: ChallengeState | ResultState): string {
  const p = new URLSearchParams()
  p.set('v', String(URL_VERSION))
  p.set('quiz', state.quiz)
  p.set('seed', state.seed)
  if ('t' in state) {
    p.set('t', state.t.toFixed(1))
    p.set('miss', String(state.miss))
    p.set('skip', String(state.skip))
    if (state.hints) p.set('hints', state.hints)
    if (state.nudge) p.set('nudge', String(state.nudge))
  }
  return '#' + p.toString()
}

const invalid = (reason: string): DecodedHash => ({ kind: 'invalid', reason })

export function decodeHash(hash: string): DecodedHash {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  if (raw === '') return { kind: 'none' }
  const p = new URLSearchParams(raw)

  if (p.get('v') !== String(URL_VERSION)) return invalid('unsupported version')
  const quiz = p.get('quiz')
  if (quiz === null || !getQuiz(quiz)) return invalid('unknown quiz')
  const seed = p.get('seed')
  if (seed === null || !isValidSeed(seed)) return invalid('bad seed')

  const tRaw = p.get('t')
  const missRaw = p.get('miss')
  const skipRaw = p.get('skip')
  const hintsRaw = p.get('hints')
  const nudgeRaw = p.get('nudge')
  if (tRaw === null && missRaw === null && skipRaw === null && hintsRaw === null && nudgeRaw === null) {
    return { kind: 'challenge', quiz, seed }
  }

  if (tRaw === null || missRaw === null || skipRaw === null) return invalid('incomplete result')
  if (!/^\d+(\.\d+)?$/.test(tRaw)) return invalid('bad time')
  const t = Number(tRaw)
  if (!Number.isFinite(t)) return invalid('bad time')
  if (!/^\d+$/.test(missRaw) || !/^\d+$/.test(skipRaw)) return invalid('bad counts')
  const miss = Number(missRaw)
  const skip = Number(skipRaw)
  if (!Number.isSafeInteger(miss) || !Number.isSafeInteger(skip)) return invalid('bad counts')
  const hints = hintsRaw ?? ''
  if (!HINTS.has(hints)) return invalid('bad hints')

  if (nudgeRaw !== null && !/^\d+$/.test(nudgeRaw)) return invalid('bad counts')
  const nudge = nudgeRaw === null ? 0 : Number(nudgeRaw)
  if (!Number.isSafeInteger(nudge)) return invalid('bad counts')

  return { kind: 'result', quiz, seed, t, miss, skip, hints, ...(nudge > 0 ? { nudge } : {}) }
}
