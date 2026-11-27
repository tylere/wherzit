// nudge: one press of the Hint button (pans toward the target).
export const PENALTIES = { 1: { miss: 10, skip: 60, nudge: 5 } } as const
export const URL_VERSION = 1

export function computeScore(
  { t, miss, skip, nudge = 0 }: { t: number; miss: number; skip: number; nudge?: number },
  v: keyof typeof PENALTIES = 1,
): number {
  const p = PENALTIES[v]
  return Math.round((t + miss * p.miss + skip * p.skip + nudge * p.nudge) * 10) / 10
}

export function formatSeconds(s: number): string {
  const tenths = Math.round(s * 10)
  const m = Math.floor(tenths / 600)
  const rest = (tenths - m * 600) / 10
  return `${m}:${rest.toFixed(1).padStart(4, '0')}`
}
