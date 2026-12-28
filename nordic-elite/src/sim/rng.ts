/** Deterministic random source. All simulation randomness goes through this: same seed, same competition. */
export interface Rng {
  next(): number
  range(a: number, b: number): number
  int(a: number, b: number): number
  gauss(mean?: number, sd?: number): number
  pick<T>(list: readonly T[]): T
  chance(p: number): boolean
  fork(label: string | number): Rng
}

export function hashSeed(...parts: (string | number)[]): number {
  let h = 2166136261
  for (const p of parts) {
    const s = String(p)
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
    h ^= 0x9e; h = Math.imul(h, 16777619)
  }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13
  return h >>> 0
}

export function makeRng(seed: number): Rng {
  let a = seed >>> 0
  let spare: number | null = null
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const rng: Rng = {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => Math.floor(lo + (hi - lo + 1) * next()),
    gauss: (mean = 0, sd = 1) => {
      if (spare !== null) { const s = spare; spare = null; return mean + sd * s }
      let u = 0, v = 0, s = 0
      do { u = next() * 2 - 1; v = next() * 2 - 1; s = u * u + v * v } while (s >= 1 || s === 0)
      const m = Math.sqrt((-2 * Math.log(s)) / s)
      spare = v * m
      return mean + sd * u * m
    },
    pick: (list) => list[Math.floor(next() * list.length)]!,
    chance: (p) => next() < p,
    fork: (label) => makeRng(hashSeed(seed, label)),
  }
  return rng
}
