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
  /** Borders/Labels used: '', 'b', 'l' or 'bl' (URL: borders=1, labels=1) */
  layers: string
  /** Hint-button presses; absent means none */
  hints?: number
}

export type DecodedHash =
  | { kind: 'none' }
  | ({ kind: 'challenge' } & ChallengeState)
  | ({ kind: 'result' } & ResultState)
  | { kind: 'invalid'; reason: string }


export function encodeHash(state: ChallengeState | ResultState): string {
  const p = new URLSearchParams()
  p.set('v', String(URL_VERSION))
  p.set('quiz', state.quiz)
  p.set('seed', state.seed)
  if ('t' in state) {
    p.set('t', state.t.toFixed(1))
    p.set('miss', String(state.miss))
    p.set('skip', String(state.skip))
    if (state.hints) p.set('hints', String(state.hints))
    if (state.layers.includes('b')) p.set('borders', '1')
    if (state.layers.includes('l')) p.set('labels', '1')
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
  const bordersRaw = p.get('borders')
  const labelsRaw = p.get('labels')
  if ([tRaw, missRaw, skipRaw, hintsRaw, bordersRaw, labelsRaw].every((v) => v === null)) {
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
  if ((bordersRaw ?? '1') !== '1' || (labelsRaw ?? '1') !== '1') return invalid('bad layers')
  const layers = (bordersRaw ? 'b' : '') + (labelsRaw ? 'l' : '')

  if (hintsRaw !== null && !/^\d+$/.test(hintsRaw)) return invalid('bad counts')
  const hints = hintsRaw === null ? 0 : Number(hintsRaw)
  if (!Number.isSafeInteger(hints)) return invalid('bad counts')

  return { kind: 'result', quiz, seed, t, miss, skip, layers, ...(hints > 0 ? { hints } : {}) }
}
