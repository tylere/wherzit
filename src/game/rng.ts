export type Rng = () => number

export function newSeed(): string {
  const [n] = crypto.getRandomValues(new Uint32Array(1))
  return n.toString(16).padStart(8, '0')
}

export function isValidSeed(s: string): boolean {
  return /^[0-9a-f]{1,8}$/.test(s)
}

// mulberry32 — frozen: share links depend on this exact sequence.
export function makeRng(seed: string): Rng {
  let a = parseInt(seed, 16) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Fisher–Yates on a copy.
export function shuffle<T>(items: T[], rng: Rng): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
