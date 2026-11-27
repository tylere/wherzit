import { describe, expect, test } from 'vitest'
import { applyGuess, currentTarget, elapsed, setHint, skipTarget, startSession, toResult, useNudge } from '../../src/game/session'

const T = [
  { id: 'NER', name: 'Niger' },
  { id: 'TCD', name: 'Chad' },
]
const start = (hints = '') => startSession({ quizId: 'q', seed: 'abc', targets: T, now: 0, hints })
const hit = (hitId: string, hitName: string) => ({ status: 'hit' as const, hitId, hitName })

describe('session', () => {
  test('startSession initial state', () => {
    const s = start()
    expect(s).toMatchObject({ quizId: 'q', seed: 'abc', index: 0, misses: 0, skips: 0, startedAt: 0, finishedAt: null, guesses: [] })
    expect(currentTarget(s)).toEqual(T[0])
  })

  test('correct guess advances', () => {
    const s = start()
    const { session, outcome } = applyGuess(s, { lng: 1, lat: 2, result: hit('NER', 'Niger'), now: 1000 })
    expect(outcome).toMatchObject({ kind: 'correct', targetName: 'Niger' })
    expect(session.index).toBe(1)
    expect(session.guesses).toEqual([{ lng: 1, lat: 2, correct: true }])
    expect(s.index).toBe(0)
    expect(s.guesses).toEqual([])
  })

  test('wrong guess counts miss, names what was hit', () => {
    const { session, outcome } = applyGuess(start(), { lng: 0, lat: 0, result: hit('TCD', 'Chad'), now: 1000 })
    expect(outcome).toEqual({ kind: 'wrong', targetName: 'Niger', hitName: 'Chad' })
    expect(session.misses).toBe(1)
    expect(session.index).toBe(0)
    expect(session.guesses[0]?.correct).toBe(false)
  })

  test('water is a miss', () => {
    const { session, outcome } = applyGuess(start(), { lng: 0, lat: 0, result: { status: 'water' }, now: 1000 })
    expect(outcome).toMatchObject({ kind: 'water', targetName: 'Niger' })
    expect(session.misses).toBe(1)
    expect(session.index).toBe(0)
  })

  test('skip adds skip and advances', () => {
    const s = start()
    const { session, skipped } = skipTarget(s, 1000)
    expect(skipped).toEqual(T[0])
    expect(session.skips).toBe(1)
    expect(session.index).toBe(1)
    expect(s.skips).toBe(0)
  })

  test('finishing sets finishedAt and toResult', () => {
    let s = start()
    s = applyGuess(s, { lng: 0, lat: 0, result: hit('TCD', 'Chad'), now: 5000 }).session
    s = applyGuess(s, { lng: 0, lat: 0, result: hit('NER', 'Niger'), now: 10000 }).session
    expect(s.finishedAt).toBeNull()
    s = skipTarget(s, 70000).session
    expect(s.finishedAt).toBe(70000)
    expect(currentTarget(s)).toBeNull()
    expect(toResult(s)).toEqual({ quiz: 'q', seed: 'abc', t: 70, miss: 1, skip: 1, layers: '' })
  })

  test('last correct guess finishes', () => {
    let s = skipTarget(start(), 1000).session
    s = applyGuess(s, { lng: 0, lat: 0, result: hit('TCD', 'Chad'), now: 2000 }).session
    expect(s.finishedAt).toBe(2000)
  })

  test('elapsed rounds to 0.1 s and stops at finish', () => {
    expect(elapsed(start(), 1234)).toBe(1.2)
    expect(elapsed(start(), 1250)).toBe(1.3)
    let s = skipTarget(start(), 1000).session
    s = skipTarget(s, 3449).session
    expect(elapsed(s, 99999)).toBe(3.4)
    expect(toResult(s).t).toBe(3.4)
  })

  test('hint use is sticky', () => {
    let s = setHint(start(), 'b', true)
    s = setHint(s, 'b', false)
    s = skipTarget(skipTarget(s, 1).session, 2).session
    expect(toResult(s).layers).toBe('b')
  })

  test('hints are ordered b then l', () => {
    let s = setHint(start(), 'l', true)
    s = setHint(s, 'b', true)
    s = skipTarget(skipTarget(s, 1).session, 2).session
    expect(toResult(s).layers).toBe('bl')
  })

  test('hints already on at start are recorded', () => {
    const s = skipTarget(skipTarget(start('l'), 1).session, 2).session
    expect(toResult(s).layers).toBe('l')
  })

  test('guesses after finish are ignored', () => {
    const s = skipTarget(skipTarget(start(), 1).session, 2).session
    const r = applyGuess(s, { lng: 0, lat: 0, result: { status: 'water' }, now: 3 })
    expect(r.outcome).toBeNull()
    expect(r.session).toBe(s)
  })
})

describe('setHint after finish', () => {

  test('a hint switched on after the run finished is not recorded', () => {

    const finished = { ...start(), finishedAt: 5000 }

    expect(setHint(finished, 'b', true).hints.has('b')).toBe(false)

  })

})

describe('useNudge (the Hint button)', () => {
  test('counts each use and records it in the result', () => {
    const s = useNudge(useNudge(start()))
    expect(s.nudges).toBe(2)
    expect(toResult(s).hints).toBe(2)
  })

  test('no uses leaves hints out of the result', () => {
    expect(toResult(start())).not.toHaveProperty('hints')
  })

  test('ignored after the run finished', () => {
    const finished = { ...start(), finishedAt: 5000 }
    expect(useNudge(finished)).toBe(finished)
  })
})
