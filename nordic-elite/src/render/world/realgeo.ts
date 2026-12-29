import { REAL, SITES, type SiteData } from '../../data/sites.ts'
import type { Venue } from '../../data/venues.ts'
import { buildCourse, type Course } from '../../sim/course.ts'
import { DEG, clamp, clamp01, lerp, smooth, smoothstep } from '../../sim/math.ts'
import { OUTRUN_END_Z, fbm2, hillEnd, landHalf, placeHill, type PlacedHill, type VenueGeo } from './geo.ts'

/** Which facility of a venue a scene shows. Hill and ski stadium of a real venue can be kilometres apart. */
export type Part = 'jump' | 'race'
export interface GroundMap { n: number; size: number; h: Float32Array; tree: Float32Array }
/** Building footprint: centre east/north, length, depth, bearing of the long side, height. */
export type Footprint = [e: number, n: number, len: number, dep: number, bearing: number, h: number]
export interface SiteMaps { id: string; near: GroundMap; far: GroundMap; buildings: Footprint[] }

const bil = (d: Float32Array, n: number, fx: number, fy: number) => {
  const x = clamp(fx, 0, n - 1.001), y = clamp(fy, 0, n - 1.001), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, k = j * n + i
  return lerp(lerp(d[k]!, d[k + 1]!, a), lerp(d[k + n]!, d[k + n + 1]!, a), b)
}
const sample = (m: GroundMap, d: Float32Array, e: number, n: number) => bil(d, m.n, (e / m.size + 0.5) * (m.n - 1), (0.5 - n / m.size) * (m.n - 1))

/** Local frame: +z points along `bearing`, +x to the left of it, y up. */
export class Frame {
  oe: number; on: number; fe: number; fn: number; bearing: number; base = 0
  constructor(oe: number, on: number, bearing: number) { this.oe = oe; this.on = on; this.bearing = bearing; this.fe = Math.sin(bearing * DEG); this.fn = Math.cos(bearing * DEG) }
  east(x: number, z: number) { return this.oe - x * this.fn + z * this.fe }
  north(x: number, z: number) { return this.on + x * this.fe + z * this.fn }
  local(e: number, n: number): [number, number] { const a = e - this.oe, b = n - this.on; return [-a * this.fn + b * this.fe, a * this.fe + b * this.fn] }
}
/** Position of the sun for a day of the year and local solar time, azimuth clockwise from north. */
export function sunAt(lat: number, day: number, hour: number): { az: number; el: number } {
  const dec = -23.44 * DEG * Math.cos(((day + 10) / 365) * 2 * Math.PI), ha = (hour - 12) * 15 * DEG, la = lat * DEG
  const el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)), az = Math.atan2(-Math.sin(ha) * Math.cos(dec), Math.sin(dec) * Math.cos(la) - Math.cos(dec) * Math.sin(la) * Math.cos(ha))
  return { az: ((az / DEG) + 360) % 360, el: el / DEG }
}

/** The slope ends where the first bend of the loop reaches it. */
function tailOf(p: PlacedHill, courses: Course[]): number {
  let u1 = p.hill.xEnd
  for (const c of courses) for (let i = 0; i < c.n; i++) { const dx = c.x[i]! - p.x0, dz = c.z[i]! - p.z0, u = dx * p.sin! + dz * p.cos!; if (u > p.hill.xK && Math.abs(dx * p.cos! - dz * p.sin!) < landHalf(p, p.hill.xU) + 4) u1 = Math.min(u1, u - c.spec.width / 2 - 2.4) }
  return u1
}
export function buildRealGeo(venue: Venue, part: Part, maps: SiteMaps): VenueGeo {
  const R = REAL[venue.id]!, here = R[part].site, site: SiteData = SITES[here]!, same = R.jump.site === R.race.site, outrun = !!R.race.outrun
  const inner = maps.near.size / 2, dem = (e: number, n: number) => {
    const q = Math.max(Math.abs(e), Math.abs(n)), t = smoothstep(inner - 170, inner - 12, q)
    return t <= 0 ? sample(maps.near, maps.near.h, e, n) : t >= 1 ? sample(maps.far, maps.far.h, e, n) : lerp(sample(maps.near, maps.near.h, e, n), sample(maps.far, maps.far.h, e, n), t)
  }
  // --- frames --------------------------------------------------------------------------------------
  const line = R.race.line, race = new Frame(0, 0, line.bearing + 90); race.oe = line.e - 40 * race.fe; race.on = line.n - 40 * race.fn
  const specs = venue.hills.map(placeHill), fits = R.jump.hills.map((a, i) => {        // the real slope gives the altitude of the take-off edge
    const f = new Frame(a.e, a.n, a.bearing), p = specs[i]!; if (R.jump.site !== here) return 0; let s = 0, c = 0
    for (let u = p.hill.xK * 0.3; u < p.hill.xU; u += 4) { s += dem(f.east(0, u), f.north(0, u)) - p.hill.landY(u); c++ } return s / c
  })
  const j0 = R.jump.hills[0]!, jump = new Frame(j0.e, j0.n, j0.bearing), z0 = OUTRUN_END_Z - specs[0]!.hill.xEnd; jump.oe -= z0 * jump.fe; jump.on -= z0 * jump.fn; jump.base = fits[0]! - (0.4 - specs[0]!.hill.yEnd)
  race.base = outrun ? fits[0]! + specs[0]!.hill.yU + 0.1 : R.race.altitude
  const F = part === 'jump' ? jump : race, showHills = part === 'jump' || same, showCourse = part === 'race' || (same && !outrun)      // the out-run is bare while they jump, the loop is laid afterwards
  const hills: PlacedHill[] = !showHills ? [] : specs.map((p, i) => {
    const a = R.jump.hills[i]!, [x0, z] = F.local(a.e, a.n), yaw = part === 'jump' ? 0 : -(a.bearing - F.bearing) * DEG, y0 = fits[i]! - F.base, own = new Frame(a.e, a.n, part === 'jump' ? F.bearing : a.bearing)
    const groundAbove = (u: number) => { const q = clamp(u, 0, p.topU + 12), track = y0 + p.hill.inrun(q * 1.03).y, g = dem(own.east(0, -u), own.north(0, -u)) - F.base; return lerp(y0 - p.spec.s - 0.3, Math.min(g, track - 1.15 - 1.4 * smooth(q / 14)), smooth(q / 7)) }
    return { ...p, x0, y0, z0: z, yaw, cos: Math.cos(yaw), sin: Math.sin(yaw), groundAbove }
  })
  const local = venue.courses.map(buildCourse), [sx, sz] = F.local(race.oe, race.on), syaw = -(race.bearing - F.bearing) * DEG, sy = race.base - F.base
  const move = (c: Course): Course => {
    if (part === 'race') return c
    const x = new Float32Array(c.n), z = new Float32Array(c.n), h = new Float32Array(c.n), heading = new Float32Array(c.n), co = Math.cos(syaw), si = Math.sin(syaw)
    for (let i = 0; i < c.n; i++) { x[i] = sx + c.x[i]! * co + c.z[i]! * si; z[i] = sz - c.x[i]! * si + c.z[i]! * co; h[i] = c.h[i]! + sy; heading[i] = c.heading[i]! + syaw }
    const m = { ...c, x, z, h, heading }; m.pos = (s, d) => { const q = c.pos(s, d); return { x: sx + q.x * co + q.z * si, z: sz - q.x * si + q.z * co, h: q.h + sy, heading: q.heading + syaw } }; return m
  }
  const courses = showCourse ? local.map(move) : []
  if (outrun && showCourse) for (const p of hills) p.tail = tailOf(p, courses)
  // --- lookups ----------------------------------------------------------------------------------------
  const CELL = 24, hash = new Map<number, { x: number; z: number; h: number; hw: number }[]>(), key = (i: number, j: number) => (i + 500) * 1000 + j + 500
  for (const c of courses) for (let i = 0; i < c.n; i += 2) { const q = { x: c.x[i]!, z: c.z[i]!, h: c.h[i]!, hw: c.spec.width / 2 }, k = key(Math.floor(q.x / CELL), Math.floor(q.z / CELL)), l = hash.get(k); if (l) l.push(q); else hash.set(k, [q]) }
  const courseDist = (x: number, z: number) => {
    const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL); let best = 1e9, sw = 0, sh = 0
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const p of hash.get(key(ci + i, cj + j)) ?? []) { const d2 = (p.x - x) ** 2 + (p.z - z) ** 2; if (d2 < 2600) { const w = 1 / (d2 * d2 + 40); sw += w; sh += w * p.h; const e = Math.sqrt(d2) - p.hw; if (e < best) best = e } }
    return { d: best, h: sw > 0 ? sh / sw : 0 }
  }
  const houses = maps.buildings.map(([e, n, len, dep, b, h]) => { const [x, z] = F.local(e, n); return { x, z, len, dep, yaw: -(b - F.bearing) * DEG, h } })
  const hHash = new Map<number, { x: number; z: number; r: number }[]>(); for (const b of houses) { const r = Math.hypot(b.len, b.dep) / 2 + 2; for (let i = Math.floor((b.x - r) / CELL); i <= Math.floor((b.x + r) / CELL); i++) for (let j = Math.floor((b.z - r) / CELL); j <= Math.floor((b.z + r) / CELL); j++) { const k = key(i, j), l = hHash.get(k), q = { x: b.x, z: b.z, r }; if (l) l.push(q); else hHash.set(k, [q]) } }
  const inStadium = (x: number, z: number, grow = 0) => { if (!showCourse) return 0; const e = F.east(x, z), n = F.north(x, z), [a, b] = race.local(e, n); return (1 - (outrun && a > 0 ? smoothstep(50 + grow, 74 + grow, a) : smoothstep(92 + grow, 135 + grow, Math.abs(a)))) * (1 - smoothstep(20 + grow, 54 + grow, Math.abs(b - 40))) }
  const height = (x: number, z: number): number => {
    const e = F.east(x, z), n = F.north(x, z), st = inStadium(x, z); let h = dem(e, n) - F.base
    h += (fbm2(x / 34, z / 34, 3) * 0.55 + fbm2(x / 9, z / 9, 2) * 0.16) * (1 - st)
    if (st > 0) h = lerp(h, sy, st)
    const c = courses.length ? courseDist(x, z) : null; if (c && c.d < 34) h = lerp(h, c.h - 0.12, 1 - smoothstep(2.2, 34, c.d))
    let cap = 1e9
    for (const p of hills) {
      const dx = x - p.x0, dz = z - p.z0, lat = Math.abs(dx * p.cos! - dz * p.sin!), u = dx * p.sin! + dz * p.cos!; if (lat > 90 || u < -p.topU - 30 || u > hillEnd(p) + 40) continue
      const half = u >= 0 ? landHalf(p, Math.min(u, p.hill.xEnd - 14)) + 3.5 : 6.5, own = u >= 0 ? p.y0 + p.hill.landY(Math.min(u, hillEnd(p))) - 0.35 : p.groundAbove(-u), soft = u >= 0 ? 26 : 15 + Math.max(0, h - own - 3) * 2.4, end = Math.max(smoothstep(6, 28, -u - p.topU), smoothstep(-2, p.tail ? 7 : 34, u - hillEnd(p))), k = (1 - smoothstep(half, half + soft, lat)) * (1 - end)
      if (k > 0) { h = lerp(h, own, k); if (u > 0 && u < hillEnd(p) + 4) cap = Math.min(cap, own + Math.max(0, lat - half) * 0.7) }
    }
    return Math.min(h, cap)                 // neighbouring hills never bury each other's landing slope
  }
  const clear = (x: number, z: number) => {
    let d = courses.length ? courseDist(x, z).d : 99
    if (inStadium(x, z, 14) > 0.4) d = Math.min(d, 0)
    for (const p of hills) {
      const dx = x - p.x0, dz = z - p.z0, lat = Math.abs(dx * p.cos! - dz * p.sin!), u = dx * p.sin! + dz * p.cos!; if (u < -p.topU - 24 || u > hillEnd(p) + (p.tail ? 6 : 60)) continue
      d = Math.min(d, lat - (u >= -4 ? p.spec.trackWidth * (u > p.hill.xU - 20 ? 1.6 : 0.72) + 17 : 25))
    }
    for (const b of hHash.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) d = Math.min(d, Math.hypot(b.x - x, b.z - z) - b.r)
    return d
  }
  const trees = (x: number, z: number) => { const e = F.east(x, z), n = F.north(x, z), q = Math.max(Math.abs(e), Math.abs(n)) < inner - 20 ? sample(maps.near, maps.near.tree, e, n) : sample(maps.far, maps.far.tree, e, n); return clamp01((q - 0.18 + fbm2(x / 46, z / 46, 2) * 0.22) * 1.5) }
  // --- what the scene has to cover -----------------------------------------------------------------------
  let x1 = -60, x2 = 60, z1 = 0, z2 = 60; const add = (x: number, z: number, m: number) => { x1 = Math.min(x1, x - m); x2 = Math.max(x2, x + m); z1 = Math.min(z1, z - m); z2 = Math.max(z2, z + m) }
  if (part === 'race') { const c = courses[0]!; for (let i = 0; i < c.n; i += 8) add(c.x[i]!, c.z[i]!, 30) } else { for (const p of hills) { add(p.x0, p.z0 - p.topU, 60); add(p.x0, p.z0 + p.hill.xEnd, 90) } if (courses.length) add(clamp(sx, -260, 260), clamp(sz, -260, 260), 40) }
  return {
    venue, hills, courses, height, clear, courseDist, lakeY: null, part, trees, houses, bounds: { x1, x2, z1, z2 }, bearing: F.bearing, lat: site.lat,
    stadium: showCourse ? { x: sx, y: sy, z: sz, yaw: syaw, courses: local, outrun } : null,
  }
}
