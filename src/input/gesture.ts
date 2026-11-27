import type { TapEvent } from './guessInput'

export interface GestureSnapshot {
  pointerType: TapEvent['pointerType']
  movedPx: number
  pointers: number
}

/**
 * Tracks pointer movement and simultaneous pointer count across one gesture
 * (first pointerdown until the last pointerup). The snapshot stays readable after
 * pointerup so a following map `click` can consume it.
 */
export function createGestureTracker() {
  const down = new Map<number, { x: number; y: number }>()
  let snap: GestureSnapshot = { pointerType: 'mouse', movedPx: 0, pointers: 0 }

  const track = (id: number, x: number, y: number) => {
    const start = down.get(id)
    if (start) snap.movedPx = Math.max(snap.movedPx, Math.hypot(x - start.x, y - start.y))
  }

  return {
    down(id: number, pointerType: TapEvent['pointerType'], x: number, y: number) {
      // A pointerdown for an id we still think is down means its pointerup was lost: start clean.
      if (down.has(id)) down.clear()
      if (down.size === 0) snap = { pointerType, movedPx: 0, pointers: 0 }
      down.set(id, { x, y })
      snap.pointers = Math.max(snap.pointers, down.size)
    },
    move: track,
    up(id: number, x: number, y: number) {
      track(id, x, y)
      down.delete(id)
    },
    snapshot: (): GestureSnapshot => ({ ...snap }),
  }
}
