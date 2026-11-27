import { describe, expect, test } from 'vitest'
import { initialInput, onCheckDone, onConfirm, onTap, type TapEvent } from '../../src/input/guessInput'

const tap = (pointerType: TapEvent['pointerType'], zoom: number, extra: Partial<TapEvent> = {}): TapEvent => ({
  pointerType,
  lng: 10,
  lat: 20,
  zoom,
  minZoom: 6,
  movedPx: 0,
  pointers: 1,
  ...extra,
})
const mouse = (zoom: number, extra: Partial<TapEvent> = {}) => tap('mouse', zoom, extra)
const touch = (zoom: number, extra: Partial<TapEvent> = {}) => tap('touch', zoom, extra)

describe('guessInput', () => {
  test('initial state has no pin and is not busy', () => {
    expect(initialInput()).toEqual({ pin: null, busy: false })
  })

  test('mouse click guesses immediately and sets busy', () => {
    const { state, action } = onTap(initialInput(), mouse(8))
    expect(action).toEqual({ type: 'guess', lng: 10, lat: 20 })
    expect(state).toEqual({ pin: null, busy: true })
  })

  test('touch tap drops a pin without guessing', () => {
    const { state, action } = onTap(initialInput(), touch(8))
    expect(action).toEqual({ type: 'pin', lng: 10, lat: 20 })
    expect(state).toEqual({ pin: { lng: 10, lat: 20 }, busy: false })
  })

  test('pen behaves like touch', () => {
    expect(onTap(initialInput(), tap('pen', 8)).action.type).toBe('pin')
  })

  test('a new touch tap replaces the existing pin', () => {
    const first = onTap(initialInput(), touch(8)).state
    const { state, action } = onTap(first, touch(8, { lng: 30, lat: 40 }))
    expect(action).toEqual({ type: 'pin', lng: 30, lat: 40 })
    expect(state.pin).toEqual({ lng: 30, lat: 40 })
  })

  test('tap below minZoom says zoom-in and clears pin', () => {
    const pinned = onTap(initialInput(), touch(8)).state
    const { state, action } = onTap(pinned, touch(5))
    expect(action).toEqual({ type: 'zoom-in' })
    expect(state.pin).toBeNull()
    expect(onTap(initialInput(), mouse(5)).action.type).toBe('zoom-in')
  })

  test('zoom equal to minZoom may guess', () => {
    expect(onTap(initialInput(), mouse(6)).action.type).toBe('guess')
  })

  test('drag beyond 6px never guesses; exactly 6px still counts', () => {
    expect(onTap(initialInput(), mouse(8, { movedPx: 7 })).action.type).toBe('ignore')
    expect(onTap(initialInput(), touch(8, { movedPx: 7 })).action.type).toBe('ignore')
    expect(onTap(initialInput(), mouse(8, { movedPx: 6 })).action.type).toBe('guess')
  })

  test('pinch end (pointers 2) never guesses', () => {
    expect(onTap(initialInput(), mouse(8, { pointers: 2 })).action.type).toBe('ignore')
    expect(onTap(initialInput(), touch(8, { pointers: 2 })).action.type).toBe('ignore')
  })

  test('ignored taps leave the pin untouched', () => {
    const pinned = onTap(initialInput(), touch(8)).state
    const { state } = onTap(pinned, touch(8, { movedPx: 20, lng: 99 }))
    expect(state).toEqual(pinned)
  })

  test('second click while checking is ignored', () => {
    let { state, action } = onTap(initialInput(), mouse(8))
    expect(action.type).toBe('guess')
    ;({ action } = onTap(state, mouse(8)))
    expect(action.type).toBe('ignore')
    ;({ action } = onTap(onCheckDone(state), mouse(8)))
    expect(action.type).toBe('guess')
  })

  test('second click of a double click is ignored even after the first check settled', () => {
    const first = onTap(initialInput(), mouse(8, { clickCount: 1 }))
    expect(first.action.type).toBe('guess')
    const settled = onCheckDone(first.state)
    expect(onTap(settled, mouse(8, { clickCount: 2 })).action.type).toBe('ignore')
  })

  test('busy tap below minZoom is ignored, not zoom-in', () => {
    const busy = onTap(initialInput(), mouse(8)).state
    expect(onTap(busy, mouse(5)).action.type).toBe('ignore')
  })

  test('confirm guesses at the pin, clears it, sets busy', () => {
    const pinned = onTap(initialInput(), touch(8)).state
    const { state, action } = onConfirm(pinned)
    expect(action).toEqual({ type: 'guess', lng: 10, lat: 20 })
    expect(state).toEqual({ pin: null, busy: true })
  })

  test('confirm without a pin is ignored', () => {
    expect(onConfirm(initialInput()).action.type).toBe('ignore')
  })

  test('double confirm counts once', () => {
    const pinned = onTap(initialInput(), touch(8)).state
    const first = onConfirm(pinned)
    expect(first.action.type).toBe('guess')
    expect(onConfirm(first.state).action.type).toBe('ignore')
    // even with a pin present, busy blocks confirm
    expect(onConfirm({ pin: { lng: 1, lat: 2 }, busy: true }).action.type).toBe('ignore')
  })

  test('onCheckDone clears busy only', () => {
    expect(onCheckDone({ pin: null, busy: true })).toEqual({ pin: null, busy: false })
  })

  test('never mutates input state', () => {
    const s = Object.freeze({ pin: Object.freeze({ lng: 1, lat: 2 }), busy: false })
    onTap(s, touch(8))
    onTap(s, mouse(5))
    onConfirm(s)
    onCheckDone(s)
    expect(s).toEqual({ pin: { lng: 1, lat: 2 }, busy: false })
  })
})
