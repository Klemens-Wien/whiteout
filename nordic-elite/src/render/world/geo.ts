import { buildCourse, type Course } from '../../sim/course.ts'
import { buildHill, type Hill } from '../../sim/hill.ts'
import { clamp, clamp01, lerp, smooth, smoothstep } from '../../sim/math.ts'
import type { TowerStyle, Venue, VenueHill } from '../../data/venues.ts'
import type { Part } from './realgeo.ts'

/** Pure geometry of a venue: where hills and courses stand and how high the ground is. No Three.js in here. */
export interface PlacedHill { spec: VenueHill; hill: Hill; x0: number; y0: number; z0: number; topU: number; groundAbove(u: number): number; yaw?: number; cos?: number; sin?: number; /** Where a race loop crosses the foot of the slope, the prepared snow of the hill ends here. */ tail?: number }
export interface HeightMap { n: number; size: number; data: Float32Array }

const RISE: Record<TowerStyle, number> = { concrete: 0.3, steel: 0.42, natural: 1, wood: 0.5, arch: 0.34, twin: 0.46 }
export const OUTRUN_END_Z = 14
/** Last metre of the hill that belongs to the hill and not to the ski stadium. */
export const hillEnd = (p: PlacedHill) => p.tail ?? p.hill.xEnd

export function placeHill(spec: VenueHill): PlacedHill {
  const hill = buildHill(spec), z0 = OUTRUN_END_Z - hill.xEnd, y0 = 0.4 - hill.yEnd
  const top = hill.inrun(hill.inrunLen + 6), topU = -top.x, k = RISE[spec.tower]
  // height of the natural ground behind the take-off, u = metres behind the edge
  const groundAbove = (u: number) => {
    const q = clamp(u, 0, topU + 12), line = hill.inrun(q * 1.03).y
    const lift = k >= 1 ? line - 1.15 - 1.6 * smooth(q / 14) : line * k - spec.s * 0.4 - 2.2 * smooth(q / 18)
    return y0 + lerp(-spec.s - 0.3, lift, smooth(q / 7)) + Math.max(0, u - topU - 12) * 0.1
  }
  return { spec, hill, x0: spec.offsetX, y0, z0, topU, groundAbove, yaw: 0, cos: 1, sin: 0 }
}

/** Half width of the prepared landing area, u = metres after the edge. */
export const landHalf = (p: PlacedHill, u: number) => {
  const w = p.spec.trackWidth, a = lerp(4.4, w * 0.52, smoothstep(0, p.hill.xK * 0.85, u))
  return lerp(a, w * 0.88, smoothstep(p.hill.xL, p.hill.xU + 26, u)) * (u > p.hill.xEnd - 14 ? Math.sqrt(Math.max(0.05, 1 - ((u - p.hill.xEnd + 14) / 14.6) ** 2)) : 1)
}

const h2 = (x: number, y: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
export function noise2(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
  return lerp(lerp(h2(xi, yi), h2(xi + 1, yi), u), lerp(h2(xi, yi + 1), h2(xi + 1, yi + 1), u), v) * 2 - 1
}
export const fbm2 = (x: number, y: number, o: number) => { let a = 1, s = 0, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * noise2(x * f + i * 17.3, y * f - i * 9.1); n += a; a *= 0.5; f *= 2.03 } return s / n }

export interface VenueGeo {
  venue: Venue
  hills: PlacedHill[]
  courses: Course[]
  height(x: number, z: number): number
  /** distance to the nearest groomed surface (course, hill, stadium) */
  clear(x: number, z: number): number
  courseDist(x: number, z: number): { d: number; h: number }
  lakeY: number | null
  part: Part
  /** share of the ground under trees, 0..1 */
  trees(x: number, z: number, h: number): number
  houses: { x: number; z: number; len: number; dep: number; yaw: number; h: number }[]
  /** area of play, gets the fine ground mesh */
  bounds: { x1: number; x2: number; z1: number; z2: number }
  /** compass bearing of +z and latitude, null for invented places */
  bearing: number | null; lat: number
  /** frame of the ski stadium: finish line at (0, 40), finishing straight along +x */
  stadium: { x: number; y: number; z: number; yaw: number; courses: Course[]; /** Start and finish lie in the out-run of the hill. */ outrun: boolean } | null
}
export const treeDensity = (x: number, z: number, h: number, look: Venue['look']) => {
  const n = fbm2(x / 130 + 40, z / 130 - 12, 3) * 0.5 + 0.5, t = 1 - smoothstep(look.treeline * 0.72, look.treeline * 1.12, h + n * 90 - 45)
  return clamp01((n - 0.62 + look.forest * 0.62) * 4) * t
}

export function buildGeo(venue: Venue, map: HeightMap | null): VenueGeo {
  const hills = venue.hills.map(placeHill), courses = venue.courses.map(buildCourse), { look } = venue
  // --- spatial hash of the course centre lines ----------------------------------------------------
  const CELL = 24, hash = new Map<number, number[]>(), pts: { x: number; z: number; h: number; hw: number }[] = []
  const key = (i: number, j: number) => (i + 500) * 1000 + j + 500
  for (const c of courses) for (let i = 0; i < c.n; i += 2) {
    const id = pts.length, x = c.x[i]!, z = c.z[i]!
    pts.push({ x, z, h: c.h[i]!, hw: c.spec.width / 2 })
    const k = key(Math.floor(x / CELL), Math.floor(z / CELL)); const l = hash.get(k); if (l) l.push(id); else hash.set(k, [id])
  }
  const R = 3
  const courseDist = (x: number, z: number) => {
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL)
    let best = 1e9, sw = 0, sh = 0
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const l = hash.get(key(ci + i, cj + j)); if (!l) continue
      for (const id of l) { const p = pts[id]!, d2 = (p.x - x) ** 2 + (p.z - z) ** 2; if (d2 < 5200) { const w = 1 / (d2 * d2 + 40); sw += w; sh += w * p.h; const e = Math.sqrt(d2) - p.hw; if (e < best) best = e } }
    }
    return { d: best, h: sw > 0 ? sh / sw : 0 }
  }
  const sinR = Math.sin(look.mountainRot), cosR = Math.cos(look.mountainRot)
  const mountain = (x: number, z: number) => {
    if (!map) return 0
    const s = 1 / (map.size * 1), u = (x * cosR - z * sinR) * s + 0.5, v = (x * sinR + z * cosR) * s + 0.5
    const fx = clamp(u, 0, 1) * (map.n - 1.001), fy = clamp(v, 0, 1) * (map.n - 1.001), i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, n = map.n, d = map.data
    return lerp(lerp(d[j * n + i]!, d[j * n + i + 1]!, a), lerp(d[(j + 1) * n + i]!, d[(j + 1) * n + i + 1]!, a), b)
  }
  const hillProfile = (p: PlacedHill, z: number) => { const u = z - p.z0; return u >= 0 ? p.y0 + p.hill.landY(Math.min(u, p.hill.xEnd)) - 0.35 : p.groundAbove(-u) }
  const height = (x: number, z: number): number => {
    const r = Math.hypot(x, z)
    // far relief grows out of the valley floor
    const m = mountain(x, z) * look.mountainScale, ramp = smoothstep(360, 3000, r)
    let h = (m + look.mountainLift * smoothstep(500, 1600, r)) * ramp * lerp(0.35, 1, ramp)
    const st = smoothstep(0, 1, Math.max(Math.abs(x) / 210 - 0.6, (z - 120) / 150, 0))                 // 0 inside the stadium
    h += look.roughness * (fbm2(x / 190 + 3.1, z / 190 - 7.7, 4) * 0.9 + 0.35) * st + fbm2(x / 34, z / 34, 3) * 0.7 * smoothstep(20, 60, Math.abs(x) + Math.max(0, z - 60)) * (0.3 + st)
    if (look.lake) { const q = smoothstep(560, 760, Math.hypot(x - 60, (z - 620) * 1.25) ); h = lerp(-7, h, clamp01(q + smoothstep(0, 140, 330 - z))) }
    // hillside: a broad slope through all hills of the venue
    let sw = 0, sh = 0, near = 1e9
    for (const p of hills) { const dx = Math.abs(x - p.x0), w = 1 / (1 + (dx / 26) ** 4); sw += w; sh += w * hillProfile(p, z); near = Math.min(near, dx) }
    if (z < OUTRUN_END_Z + 30) {
      const slope = sh / sw, zf = 1 - smoothstep(OUTRUN_END_Z - 6, OUTRUN_END_Z + 30, z)
      const lo = Math.min(...hills.map((p) => p.x0)), hi = Math.max(...hills.map((p) => p.x0)), ox = Math.max(0, lo - x, x - hi)
      const wide = 1 - smoothstep(30, 250, ox + fbm2(z / 90, x / 90, 2) * 26)
      const back = 1 - smoothstep(0, 420, -z - 330)
      const z1 = hills[0]!.z0, tgt = lerp(slope, Math.max(slope, h), smoothstep(10, 120, z1 - z))
      h = lerp(h, tgt + fbm2(x / 40, z / 40, 3) * 2.2 * smoothstep(20, 60, near), wide * zf * back)
    }
    // courses cut into the slope
    const c = courseDist(x, z)
    if (c.d < 46) h = lerp(h, c.h - 0.12, 1 - smoothstep(2.5, 46, c.d))
    // exact profile below the prepared hill
    for (const p of hills) {
      const u = z - p.z0, bk = smoothstep(10, 60, -u - p.topU); if (u > p.hill.xEnd + 4 || bk >= 1) continue
      const half = u >= 0 ? landHalf(p, Math.min(u, p.hill.xEnd - 14)) + 3.5 : 7, dx = Math.abs(x - p.x0)
      if (dx < half + 16) h = lerp(hillProfile(p, z), h, Math.max(bk, smoothstep(half, half + 16, dx)))
    }
    return h
  }
  const clear = (x: number, z: number) => {
    let d = courseDist(x, z).d
    if (z > 8 && z < 66 && Math.abs(x) < 150) d = Math.min(d, 0)
    for (const p of hills) {
      const u = z - p.z0; if (u < -p.topU - 24 || z > 60) continue
      const half = u >= -4 ? p.spec.trackWidth * (u > p.hill.xU - 20 ? 1.5 : 0.72) + 17 : 25
      d = Math.min(d, Math.abs(x - p.x0) - half)
    }
    return d
  }
  return {
    venue, hills, courses, height, clear, courseDist, lakeY: look.lake ? -6.4 : null, part: 'race', trees: (x, z, h) => treeDensity(x, z, h, look), houses: [],
    bounds: { x1: -330, x2: 560, z1: -430, z2: 440 }, bearing: null, lat: 47, stadium: { x: 0, y: 0, z: 0, yaw: 0, courses, outrun: false },
  }
}
