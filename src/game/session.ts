import type { GuessResult } from '../geo/hitTest'
import type { ResultState } from './urlState'

export type Target = { id: string; name: string }
export type Hint = 'b' | 'l'
export type Guess = { lng: number; lat: number; correct: boolean }

export type Session = {
  quizId: string
  seed: string
  targets: Target[]
  index: number
  misses: number
  skips: number
  /** Hint-button presses */
  nudges: number
  hints: Set<Hint>
  startedAt: number
  finishedAt: number | null
  guesses: Guess[]
}

export type Outcome = { kind: 'correct' | 'wrong' | 'water'; targetName: string; hitName?: string }

export function startSession(args: {
  quizId: string
  seed: string
  targets: Target[]
  now: number
  hints?: string
}): Session {
  const hints = new Set<Hint>()
  for (const c of args.hints ?? '') if (c === 'b' || c === 'l') hints.add(c)
  return {
    quizId: args.quizId,
    seed: args.seed,
    targets: args.targets,
    index: 0,
    misses: 0,
    skips: 0,
    nudges: 0,
    hints,
    startedAt: args.now,
    finishedAt: null,
    guesses: [],
  }
}

export const currentTarget = (s: Session): Target | null => s.targets[s.index] ?? null

const advance = (s: Session, now: number): number | null => (s.index + 1 >= s.targets.length ? now : s.finishedAt)

export function applyGuess(
  s: Session,
  args: { lng: number; lat: number; result: Exclude<GuessResult, { status: 'error' }>; now: number },
): { session: Session; outcome: Outcome | null } {
  const target = currentTarget(s)
  if (s.finishedAt !== null || !target) return { session: s, outcome: null }
  const { lng, lat, result, now } = args
  const correct = result.status === 'hit' && result.hitId === target.id
  const guesses = [...s.guesses, { lng, lat, correct }]
  if (correct) {
    return {
      session: { ...s, index: s.index + 1, guesses, finishedAt: advance(s, now) },
      outcome: { kind: 'correct', targetName: target.name },
    }
  }
  const outcome: Outcome =
    result.status === 'hit'
      ? { kind: 'wrong', targetName: target.name, hitName: result.hitName }
      : { kind: 'water', targetName: target.name }
  return { session: { ...s, misses: s.misses + 1, guesses }, outcome }
}

export function skipTarget(s: Session, now: number): { session: Session; skipped: Target } {
  const skipped = currentTarget(s)
  if (s.finishedAt !== null || !skipped) throw new Error('skipTarget on finished session')
  return {
    session: { ...s, skips: s.skips + 1, index: s.index + 1, finishedAt: advance(s, now) },
    skipped,
  }
}

export function setHint(s: Session, hint: Hint, on: boolean): Session {
  if (!on || s.finishedAt !== null || s.hints.has(hint)) return s
  return { ...s, hints: new Set(s.hints).add(hint) }
}

export function useNudge(s: Session): Session {
  return s.finishedAt !== null ? s : { ...s, nudges: s.nudges + 1 }
}

export function elapsed(s: Session, now: number): number {
  const ms = (s.finishedAt ?? now) - s.startedAt
  return Math.round(ms / 100) / 10
}

export function toResult(s: Session): ResultState {
  return {
    quiz: s.quizId,
    seed: s.seed,
    t: elapsed(s, s.finishedAt ?? s.startedAt),
    miss: s.misses,
    skip: s.skips,
    layers: (s.hints.has('b') ? 'b' : '') + (s.hints.has('l') ? 'l' : ''),
    ...(s.nudges > 0 ? { hints: s.nudges } : {}),
  }
}
