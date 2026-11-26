export type Pt = { x: number; y: number }

/** Even-odd ray casting over all rings of a feature (holes and multipolygon parts need no classification). */
export function pointInRings(pt: Pt, rings: Pt[][]): boolean {
  let inside = false
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i]!
      const b = ring[j]!
      if (a.y > pt.y !== b.y > pt.y && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
    }
  }
  return inside
}
