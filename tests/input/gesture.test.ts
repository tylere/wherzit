import { describe, expect, test } from 'vitest'
import { createGestureTracker } from '../../src/input/gesture'

describe('gesture tracker', () => {
  test('stationary tap: zero movement, one pointer, type recorded', () => {
    const g = createGestureTracker()
    g.down(1, 'touch', 100, 100)
    g.up(1, 100, 100)
    expect(g.snapshot()).toEqual({ pointerType: 'touch', movedPx: 0, pointers: 1 })
  })

  test('movedPx is distance from down position at pointerup', () => {
    const g = createGestureTracker()
    g.down(1, 'mouse', 10, 10)
    g.up(1, 13, 14)
    expect(g.snapshot().movedPx).toBe(5)
  })

  test('movement during the gesture counts even if the pointer returns', () => {
    const g = createGestureTracker()
    g.down(1, 'mouse', 10, 10)
    g.move(1, 40, 10)
    g.up(1, 10, 10)
    expect(g.snapshot().movedPx).toBe(30)
  })

  test('tracks max simultaneous pointers across the gesture', () => {
    const g = createGestureTracker()
    g.down(1, 'touch', 0, 0)
    g.down(2, 'touch', 50, 50)
    g.up(2, 50, 50)
    g.up(1, 0, 0)
    expect(g.snapshot().pointers).toBe(2)
  })

  test('a new gesture resets after all pointers are up', () => {
    const g = createGestureTracker()
    g.down(1, 'touch', 0, 0)
    g.down(2, 'touch', 50, 50)
    g.up(2, 50, 50)
    g.up(1, 0, 0)
    g.down(3, 'mouse', 5, 5)
    g.up(3, 5, 5)
    expect(g.snapshot()).toEqual({ pointerType: 'mouse', movedPx: 0, pointers: 1 })
  })

  test('a fresh pointerdown after a lost pointerup starts a clean gesture', () => {
    const g = createGestureTracker()
    g.down(1, 'mouse', 0, 0)
    g.move(1, 300, 300) // released over the HUD: no pointerup delivered
    g.down(1, 'mouse', 50, 50)
    g.up(1, 50, 50)
    expect(g.snapshot()).toEqual({ pointerType: 'mouse', movedPx: 0, pointers: 1 })
  })

  test('move for an unknown pointer is ignored', () => {
    const g = createGestureTracker()
    g.move(9, 100, 100)
    expect(g.snapshot().movedPx).toBe(0)
  })
})
