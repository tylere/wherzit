import type { LngLat } from './skipView'

const RAD = Math.PI / 180

/** The point `fraction` of the way from `from` to `to` along the great circle (the Hint button's pan target). */
export function nudgeCenter(from: LngLat, to: LngLat, fraction = 0.5): LngLat {
  const toVec = ([lng, lat]: LngLat) => [
    Math.cos(lat * RAD) * Math.cos(lng * RAD),
    Math.cos(lat * RAD) * Math.sin(lng * RAD),
    Math.sin(lat * RAD),
  ]
  const a = toVec(from)
  const b = toVec(to)
  const dot = Math.min(1, Math.max(-1, a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!))
  const angle = Math.acos(dot)
  if (angle < 1e-12) return [from[0], from[1]]
  const wa = Math.sin((1 - fraction) * angle) / Math.sin(angle)
  const wb = Math.sin(fraction * angle) / Math.sin(angle)
  const [x, y, z] = [0, 1, 2].map((i) => wa * a[i]! + wb * b[i]!) as [number, number, number]
  return [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD]
}

/** How far one Hint press moves toward the target: a random 5-10% of the way. */
export const nudgeFraction = (rand: () => number = Math.random): number => 0.05 + 0.05 * rand()
