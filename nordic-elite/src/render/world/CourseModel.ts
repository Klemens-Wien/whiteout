import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Course } from '../../sim/course.ts'
import { clamp, smoothstep } from '../../sim/math.ts'
import { makeRng } from '../../sim/rng.ts'
import { FLAG_CELLS } from '../../data/nations.ts'
import { Builder, type V3 } from './Builder.ts'
import { hillEnd, type VenueGeo } from './geo.ts'
import { groomedMaterial, trail } from './groomed.ts'
import type { Seat } from './HillModel.ts'
import { bannerBand, finishTexture, laneBoards, laneBoardTexture, numberBoards, numberTexture } from './signs.ts'
import { gable, roofUnderside, standRear, towerSides } from './facades.ts'
import { floodMast } from './stands.ts'
import { VideoWall } from './videoWall.ts'
import { clodMaterial } from './rocks.ts'
import type { WorldTex } from './textures.ts'

const CLASSIC = 1.9
interface Ctx { tex: WorldTex; structure: THREE.Material; banner: THREE.Material; accent: string; lamps: boolean; chunks: number; clod: THREE.BufferGeometry }
/** Stretch round the finish line on which the main loop runs straight: lane boards and lane marks end with it. */
function straightOf([c]: Course[]): [number, number] {
  const run = (d: 1 | -1) => { let i = 0; while (i < c!.n / 2 && Math.abs(c!.z[(i * d + c!.n) % c!.n]! - 40) < 0.8) i++; return c!.x[((i - 1) * d + c!.n) % c!.n]! }
  return [run(-1), run(1)]
}
/** Loops, ski stadium and trackside people. Built in the frame of the stadium: finish line at (0, 40), finishing straight along +x. */
export class CourseModel extends THREE.Group {
  seats: Seat[] = []
  flags: { p: V3; cell: number; w: number; h: number }[] = []
  lamps: V3[] = []
  wall: VideoWall
  /** Side of the grandstand: 1 = right of the finishing straight. */
  side: 1 | -1 = 1
  private own: { dispose(): void }[] = []
  private cs: Course[]; private gy: (x: number, z: number) => number
  constructor(geo: VenueGeo, cx: Ctx) {
    super()
    const st = geo.stadium!, co = Math.cos(st.yaw), si = Math.sin(st.yaw); this.position.set(st.x, st.y, st.z); this.rotation.y = st.yaw; this.cs = st.courses
    const gy = this.gy = (x, z) => geo.height(st.x + x * co + z * si, st.z - x * si + z * co) - st.y
    const B = new Builder(), rng = makeRng(21), bands: THREE.BufferGeometry[] = [], z0 = 40, half = this.cs[0]!.spec.width / 2, [first, last] = straightOf(this.cs)
    this.cs.forEach((c, ci) => { this.trail(c, ci, cx); this.furnish(c, ci, B, bands, rng, cx) })
    if (cx.chunks) this.clods(cx.chunks, cx)

    // --- where the grandstand fits: the side and the stretch that no loop crosses --------------------------------
    const free = (s: number) => { let a = -60, b = 58; const z1 = z0 + s * (half + 7), z2 = z0 + s * (half + 34); for (const c of this.cs) for (let i = 0; i < c.n; i += 2) { const x = c.x[i]!, z = c.z[i]!; if ((z - z1) * s > -4 && (z2 - z) * s > -6 && x > a - 7 && x < b + 7) { if (x < -2) a = x + 8; else b = x - 8 } } for (const h of geo.hills) { const [dx, dz] = [h.x0 - st.x, h.z0 - st.z], hx = dx * co - dz * si, hz = dx * si + dz * co; for (let u = -h.topU; u < hillEnd(h) + 14; u += 10) { const yw = (h.yaw ?? 0) - st.yaw, x = hx + Math.sin(yw) * u, z = hz + Math.cos(yw) * u, r = h.spec.trackWidth * 0.9 + 6; if ((z - z1) * s > -r && (z2 - z) * s > -r && x > a - r && x < b + r) { if (x < -2) a = x + r; else b = x - r } } } let rough = 0; for (let x = a; x <= b; x += 12) rough = Math.max(rough, Math.abs(gy(x, z0 + s * (half + 24)))); return { a, b, w: Math.max(0, b - a) - Math.max(0, rough - 3) * 3 } }
    const R = free(1), L = free(-1), S = this.side = geo.bearing === null || R.w >= L.w ? 1 : -1, F = S > 0 ? R : L, wide = F.b - F.a

    // --- prepared floor of the stadium, lane marks, finish line ------------------------------------------------------
    { const g = new THREE.PlaneGeometry(190, 40, 48, 10).rotateX(-Math.PI / 2).translate(0, 0, z0), p = g.attributes.position!, uv = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, gy(x, z) + 0.05 - 0.5 * smoothstep(80, 95, Math.abs(x)) - 0.5 * smoothstep(15, 20, Math.abs(z - z0))); uv.set([z - z0, x + 95, 0, 0], i * 4) } g.setAttribute('guv', new THREE.BufferAttribute(uv, 4)); g.computeVertexNormals(); const m = groomedMaterial(cx.tex, 'course'); m.u.uHalf.value = 1; m.polygonOffsetFactor = -0.3; const o = new THREE.Mesh(g, m); o.receiveShadow = true; this.add(o); this.own.push(g, m) }
    const paint = (color: string, q: [number, number, number, number][]) => { const g = mergeGeometries(q.map(([x, z, w, d]) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, gy(x, z) + 0.17, z)))!, m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), o = new THREE.Mesh(g, m); o.receiveShadow = true; this.add(o); this.own.push(g, m) }
    paint('#b01224', [[0, z0, 0.35, half * 2 + 1], [-8.5, z0, 0.12, half * 2 + 1], [-17, z0, 0.12, half * 2 + 1]]); paint('#2b62b4', [-1, 1].flatMap((k) => Array.from({ length: 22 }, (_, i) => [-78 + i * 3.5, z0 + k * (half / 3), 1.6, 0.07] as [number, number, number, number]).filter(([x]) => x > first)))
    // --- finish gate ---------------------------------------------------------------------------------------------------
    for (const s of [-1, 1]) { B.box([0, 3.2, z0 + s * (half + 1.7)], [1.1, 6.8, 0.55], '#0d1c33', { rough: 0.45 }); B.box([0, 3.2, z0 + s * (half + 1.42)], [0.5, 6.6, 0.06], '#dfe7f2', { rough: 0.4 }); B.box([0, 0.35, z0 + s * (half + 1.7)], [2.2, 0.7, 1.4], '#dfe3e7', { rough: 0.9 }) }
    { const t = finishTexture(geo.venue.place), m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }), w = half * 2 + 4, g = new THREE.BoxGeometry(1.1, w / 8, w); const uv = g.attributes.uv!; for (let i = 8; i < 24; i++) uv.setXY(i, 0.01, 0.99); const o = new THREE.Mesh(g, m); o.position.set(0, 6.4 + w / 16, z0); o.castShadow = true; this.add(o); this.own.push(t, m, g) }
    B.box([-0.7, 6.1, z0], [0.3, 0.42, 3.4], '#14181c', { rough: 0.3 }); for (const s of [-1, 1]) B.box([-3.2, 0.75, z0 + s * (half + 1.3)], [0.24, 1.5, 0.24], '#e0e4e8', { metal: 0.5 })
    // --- lane boards -------------------------------------------------------------------------------------------------------
    { const y = (x: number, z: number) => gy(x, z) + 0.1, rows: { a: V3; b: V3; cells: number[] }[] = [], row = (from: number, to: number, d: number, cells: number[]) => { const x1 = Math.max(from, first), x2 = Math.min(to, last); if (x2 - x1 > 12) rows.push({ a: [x1, y(x1, z0 + d), z0 + d], b: [x2, y(x2, z0 + d), z0 + d], cells }) }; for (const s of [-1, 1]) { row(-80, -5, s * (half + 1.15), [0, 0, 3]); row(5, 74, s * (half + 1.15), [1, 1, 2]) } for (const k of [1, 2]) { row(-72, -12, -S * (half + 1.15 + k * 3.1), [0, 3, 0]); row(-62, -20, S * (half + 1.15 + k * 2.6), [1, 2]) } row(12, 58, -S * (half + 5.4), [1, 1, 0])
      const t = laneBoardTexture(geo.venue.place), m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, side: THREE.DoubleSide }), g = laneBoards(rows), o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; this.add(o); this.own.push(t, m, g) }
    // --- grandstand ------------------------------------------------------------------------------------------------------------
    if (wide > 24) {
      const N = 21, D = 0.86, H = 0.43, zf = half + 8.2, cxx = (F.a + F.b) / 2, zz = (d: number) => z0 + S * d, base = Math.min(...[F.a, cxx, F.b].map((x) => gy(x, zz(zf + 6)))), yaw = S > 0 ? Math.PI : 0
      B.box([cxx, base / 2 + 0.2, zz(zf + N * D * 0.5)], [wide, Math.max(1.4, 1.6 - base), N * D], '#8d949c')
      for (let i = 0; i < N; i++) { const z = zz(zf + i * D), y = 0.7 + i * H; B.box([cxx, y - 0.62, z], [wide, 1.25, D], i % 2 ? '#a3aab2' : '#b2b8bf', { rough: 0.9 }); for (let q = 0; q < wide / 0.56; q++) { const x = F.a + 0.3 + q * 0.56; if (Math.abs(((x - F.a) % 19.5) - 9.75) < 9.1) this.seats.push({ p: [x, y + 0.02, z], yaw, s: 1 }) } }
      for (let x = F.a + 0.2; x < F.b; x += 19.5) B.beam([x, 0.8, zz(zf)], [x, 0.8 + N * H, zz(zf + N * D)], 0.9, 0.12, '#d7dbe0', { rough: 0.9 })
      const zb = zf + N * D + 0.3, yt = 0.7 + N * H; const bays = Math.max(2, Math.round(wide / 12)); bands.push(bannerBand(standRear(B, { a: F.a, b: F.b, at: zz, wall: zb, top: yt + 5.6, bays, ground: gy, accent: cx.accent }), 1.7, 8.4, 6, 0))
      for (let x = F.a + 4; x < F.b - 2; x += 8) B.box([x + 2, yt + 1.75, zz(zb - 0.9)], [7.2, 2.5, 1.7], '#16232f', { rough: 0.1, metal: 0.6, glow: 0.2 })
      B.box([cxx, yt + 3.15, zz(zb - 0.9)], [wide, 0.25, 2.4], '#e6eaee', { rough: 0.5 })
      const ry = yt + 6.6; B.box([cxx, ry, zz(zb - 8.4)], [wide + 3, 0.34, 18.5], '#dfe4e9', { metal: 0.3, rough: 0.45, rot: [S * 0.075, 0, 0] })
      roofUnderside(B, { a: F.a, b: F.b, at: zz, y: (d) => ry - 0.075 * (d - zb + 8.4), from: zb - 16, to: zb - 1, rot: S * 0.075 })
      for (let x = F.a; x <= F.b + 0.1; x += wide / bays) { B.beam([x, base - 1, zz(zb + 1.6)], [x, ry + 1.2, zz(zb + 0.6)], 0.5, 0.5, '#e3e8ed', { metal: 0.5 }); B.truss([x, ry + 0.7, zz(zb)], [x, ry + 0.15, zz(zf + 2.6)], 0.8, '#cfd6dd', 9, 0.1) }
      bands.push(bannerBand(S > 0 ? [[F.b + 1.5, ry - 1.35, zz(zf + 1.0)], [F.a - 1.5, ry - 1.35, zz(zf + 1.0)]] : [[F.a - 1.5, ry - 1.35, zz(zf + 1.0)], [F.b + 1.5, ry - 1.35, zz(zf + 1.0)]], 1.25, 6.8, 2, 0), bannerBand(S > 0 ? [[F.b, 0.08, zz(zf - 0.9)], [F.a, 0.08, zz(zf - 0.9)]] : [[F.a, 0.08, zz(zf - 0.9)], [F.b, 0.08, zz(zf - 0.9)]], 1.0, 5.4, 4))
      for (const e of [F.a - 0.1, F.b + 0.1]) gable(B, { x: e, front: zz(zf - 0.4), rear: zz(zb), top: yt + 1.1 })
      for (let x = F.a + 2; x < F.b; x += 0.62) if (rng.next() < 0.8) this.seats.push({ p: [x, gy(x, zz(zf - 1.7)) + 0.05, zz(zf - 1.6 - rng.next() * 1.4)], yaw, s: 1 })
      for (let i = 0, n = Math.floor(wide / 7.4); i <= n; i++) { const x = F.a + (wide * i) / n; B.beam([x, ry + 0.6, zz(zb - 1)], [x, ry + 7, zz(zb - 1)], 0.09, 0.09, '#e8ecf0', { metal: 0.6 }); this.flags.push({ p: [x, ry + 6.9, zz(zb - 1)], cell: (i * 3) % FLAG_CELLS, w: 2.3, h: 1.45 }) }
    }
    // --- finish tower with timber louvres, opposite the stand ---------------------------------------------------------------------
    const zo = (d: number) => z0 - S * d, clearAt = (x: number, d: number, r: number) => { const z = zo(d); for (const c of this.cs) for (let i = 0; i < c.n; i += 2) if (Math.hypot(c.x[i]! - x, c.z[i]! - z) < r) return false; return !geo.hills.some((h) => { const dx = st.x + x * co + z * si - h.x0, dz = st.z - x * si + z * co - h.z0, lat = Math.abs(dx * (h.cos ?? 1) - dz * (h.sin ?? 0)), u = dx * (h.sin ?? 0) + dz * (h.cos ?? 1); return u > -h.topU && u < hillEnd(h) + 6 && lat < h.spec.trackWidth + 4 }) }
    const td = half + 16; if (!st.outrun && clearAt(9, td, 13)) {
      const g = gy(9, zo(td)) - 1, f = S > 0 ? 1 : -1; B.box([9, g + 7.5, zo(td)], [17, 15, 8], '#8a6a47', { rough: 0.9 }); towerSides(B, { x: 9, z: zo(td), foot: g, w: 17, d: 8, h: 15 }); const zf = zo(td - 4.05)
      for (let i = 0; i < 3; i++) { const y = g + 3.6 + i * 4.3; B.box([9, y, zf], [16.2, 2.3, 0.3], '#14212d', { rough: 0.08, metal: 0.6, glow: 0.22 }); B.box([9, y + 1.75, zf + f * 0.3], [17.6, 0.5, 1.5], '#e9edf0', { rough: 0.5 }) }
      for (let x = 0.7; x <= 17.4; x += 0.42) { B.box([x, g + 7.6, zf + f * 0.62], [0.09, 13.2, 0.2], x % 0.84 < 0.42 ? '#b98e5c' : '#a87c4b', { rough: 0.85 }) } B.box([9, g + 15.4, zo(td)], [19, 0.5, 10.6], '#e9edf0', { rough: 0.5 }); B.box([9, g + 16.9, zo(td + 1)], [9, 2.6, 5], '#14212d', { rough: 0.08, metal: 0.6, glow: 0.3 }); B.box([9, g + 18.4, zo(td + 1)], [10.2, 0.35, 6.2], '#e9edf0')
      bands.push(bannerBand(f > 0 ? [[0.4, g + 0.9, zf + 0.85], [17.6, g + 0.9, zf + 0.85]] : [[17.6, g + 0.9, zf - 0.85], [0.4, g + 0.9, zf - 0.85]], 1.15, 4.3, 0, 0), bannerBand(f > 0 ? [[0.4, g + 13.7, zf + 0.85], [17.6, g + 13.7, zf + 0.85]] : [[17.6, g + 13.7, zf - 0.85], [0.4, g + 13.7, zf - 0.85]], 1.2, 5.7, 5, 0))
      for (let i = 0; i < 5; i++) { const x = 1 + i * 4; B.beam([x, g + 15.5, zo(td + 3)], [x, g + 22, zo(td + 3)], 0.08, 0.08, '#e8ecf0', { metal: 0.6 }); this.flags.push({ p: [x, g + 21.9, zo(td + 3)], cell: (i * 5 + 1) % FLAG_CELLS, w: 2, h: 1.25 }) }
    }
    // --- partner wall, team cabins, camera platforms, press row ---------------------------------------------------------------------
    { const d = half + 11.5, pts = (a: number, b: number): V3[] => (S > 0 ? [[a, 0.05, zo(d)], [b, 0.05, zo(d)]] : [[b, 0.05, zo(d)], [a, 0.05, zo(d)]]); if (clearAt(40, d, 6) && clearAt(28, d, 6)) for (let i = 0; i < 3; i++) bands.push(bannerBand(pts(23, 49), 0.95, 4.3, i * 3 + 1, 0.15 + i * 0.97)); if (clearAt(-30, d, 5) && clearAt(-55, d, 5)) bands.push(bannerBand(pts(-66, -14), 0.95, 5.2, 1)) }
    for (let i = 0; i < 12; i++) { const x = -84 + i * 6.5, d = half + 19 + (i % 2) * 0.7; if (x > -10 || !clearAt(x, d, 7)) continue; const y = gy(x, zo(d)); B.box([x, y + 1.3, zo(d)], [5.7, 2.7, 2.7], ['#e7eaed', '#1d3f78', '#dfe3e6', cx.accent][i % 4]!, { rough: 0.55 }); B.box([x, y + 1.45, zo(d - 1.37)], [1.6, 1, 0.06], '#1b2a38', { rough: 0.15, metal: 0.4, glow: 0.12 }); B.box([x + 1.7, y + 1.05, zo(d - 1.37)], [0.95, 2.1, 0.06], '#8d959d', { rough: 0.4 }) }
    for (const [x, d] of [[22, half + 6.4], [-24, half + 9.5]] as const) if (clearAt(x, d, 3.4)) { const y = gy(x, zo(d)); B.box([x, y + 1.1, zo(d)], [2.2, 0.16, 2.2], '#3a4048'); for (const a of [-1, 1]) for (const b of [-1, 1]) B.beam([x + a, y, zo(d + b)], [x + a, y + 2.1, zo(d + b)], 0.06, 0.06, '#aab1b8', { metal: 0.6 }); B.beam([x, y + 1.1, zo(d)], [x, y + 2.5, zo(d)], 0.12, 0.12, '#22262b'); B.box([x - 0.1, y + 2.65, zo(d)], [0.9, 0.36, 0.32], '#191c20', { rough: 0.4 }); this.seats.push({ p: [x + 0.55, y + 1.2, zo(d + 0.3)], yaw: 0, s: 1 }) }
    if (F.w > 24 || geo.bearing === null) for (let x = -58; x < 20; x += 0.95) if (rng.next() < 0.55 && clearAt(x, half + 13.2, 3)) this.seats.push({ p: [x, gy(x, zo(half + 13.2)) + 0.02, zo(half + 12.8 + rng.next() * 1.4)], yaw: 0, s: 1, snow: true })
    // --- flood lights and video wall ------------------------------------------------------------------------------------------------------
    for (const [x, d] of [[-70, -14], [70, -14], [-70, 25], [70, 25], [-20, -15.5]] as const) { const dd = -d * 1; if (!clearAt(x, dd, 5) && geo.bearing !== null) continue; const z = zo(dd), y = gy(x, z); this.lamps.push(floodMast(B, [x, y, z], y + 19, [x * 0.45, 0, z0])) }
    const wd = half + 13.5, wx = clearAt(60, wd, 7) ? 60 : 78, wy = gy(wx, zo(wd)), wa = (S > 0 ? 0 : Math.PI) - S * 0.75; this.wall = new VideoWall(12.4, 7); this.wall.mesh.position.set(wx, wy + 7.6, zo(wd)); this.wall.mesh.rotation.y = wa; this.add(this.wall.mesh)
    { const c = Math.cos(wa), s = Math.sin(wa), z = zo(wd); B.box([wx - s * 0.35, wy + 7.6, z - c * 0.35], [13.1, 7.7, 0.5], '#22272d', { rot: [0, wa, 0], rough: 0.5 }); for (const q of [-4, 4]) B.beam([wx + c * q - s * 0.5, wy - 1, z - s * q - c * 0.5], [wx + c * q - s * 0.5, wy + 5, z - s * q - c * 0.5], 0.42, 0.42, '#454b53', { metal: 0.6 }) }

    const bg = mergeGeometries(bands)!; bands.forEach((b) => b.dispose()); const bm = new THREE.Mesh(bg, cx.banner); bm.castShadow = true; bm.receiveShadow = true; this.add(bm); this.own.push(bg)
    const sm = B.build(cx.structure); if (sm) { this.add(sm); this.own.push(sm.geometry) }
    // lists for crowd, flags and lights are handed over in world coordinates
    const out = (p: V3): V3 => [st.x + p[0] * co + p[2] * si, st.y + p[1], st.z - p[0] * si + p[2] * co]; for (const s of this.seats) s.p = out(s.p); for (const f of this.flags) f.p = out(f.p); this.lamps = this.lamps.map(out)
  }
  private inStadium(c: Course, s: number) { const p = c.pos(s, 0); return Math.abs(p.x) < 82 && Math.abs(p.z - 40) < 13 }
  /** How far a point is from any trail other than its own stretch. */
  private apart(c: Course, k: number, x: number, z: number) { let b = 1e9; for (const o of this.cs) for (let i = 0; i < o.n; i += 2) { if (o === c) { const a = Math.abs(i - k); if (Math.min(a, c.n - a) * c.step < 40) continue } b = Math.min(b, (o.x[i]! - x) ** 2 + (o.z[i]! - z) ** 2) } return Math.sqrt(b) }
  private trail(c: Course, ci: number, cx: Ctx) {
    const w = c.spec.width / 2 + 0.7, n = c.n, bl: number[] = [], br: number[] = [], cl: number[] = []
    for (let i = 0; i < n; i++) { const hd = c.heading[i]!, rx = -Math.cos(hd), rz = Math.sin(hd), x = c.x[i]!, z = c.z[i]!, st = this.inStadium(c, i * c.step) ? 0 : 1, side = (d: number) => clamp((this.apart(c, i, x + rx * d, z + rz * d) - w - 1.2) / 3, 0, 1) * st; bl.push(side(-w - CLASSIC - 1.6)); br.push(side(w + 1.6)); cl.push(ci ? 0 : side(-w - 1.2)) }
    const soft = (a: number[]) => a.map((_, i) => { let m = 1, s = 0; for (let q = -6; q <= 6; q++) m = Math.min(m, a[(i + q + n) % n]!); for (let q = -4; q <= 4; q++) s += a[(i + q + n) % n]!; return Math.min(m, s / 9) }), sm = (a: number[]) => a.map((_, i) => { let s = 0; for (let q = -5; q <= 5; q++) s += a[(i + q + n) % n]!; return s / 11 }), L = sm(soft(bl)), R = sm(soft(br)), C = sm(soft(cl)).map((v) => (v > 0.98 ? 1 : v))
    const rows = []; for (let i = 0; i <= n; i++) { const k = i % n, hd = c.heading[k]!; rows.push({ x: c.x[k]!, y: c.h[k]! + (ci ? 0 : 0.02), z: c.z[k]!, rx: -Math.cos(hd), rz: Math.sin(hd), half: w, s: i * c.step, bl: L[k]!, br: R[k]!, cl: C[k]! }) }
    const mat = groomedMaterial(cx.tex, 'course'); mat.u.uHalf.value = w; if (ci) { mat.polygonOffsetFactor = -0.5; mat.polygonOffsetUnits = -1 }
    const g = trail(rows, CLASSIC, 9), m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; this.add(m); this.own.push(g, mat); this.edge.push({ L, R, C })
  }
  private edge: { L: number[]; R: number[]; C: number[] }[] = []
  /** Lumps of ploughed snow on the berms. */
  private clods(count: number, cx: Ctx) {
    const m = clodMaterial(cx.tex), r = makeRng(8), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), list: THREE.Matrix4[] = [], c = this.cs[0]!, e = this.edge[0]!, w = c.spec.width / 2 + 0.7
    for (let i = 0; i < count; i++) {
      const s = r.next() * c.length, k = Math.floor(s / c.step) % c.n, left = r.next() < 0.5, b = left ? e.L[k]! : e.R[k]!; if (b < 0.55) continue
      const o = 0.2 + r.next() ** 1.3 * 2.9, d = left ? -(w + CLASSIC * e.C[k]! + o) : w + o, p = c.pos(s, d), z = (0.018 + r.next() ** 4 * 0.085) * (o < 0.4 ? 0.6 : 1), h = o < 1 ? 0.36 * o : o < 2 ? 0.36 : 0.36 - (o - 2) * 0.75
      list.push(M.compose(new THREE.Vector3(p.x, p.h + h * b - z * 0.15, p.z), Q.setFromEuler(E.set(r.next() * 6, r.next() * 6, 0)), new THREE.Vector3(z * r.range(0.8, 1.4), z * r.range(0.6, 1), z)).clone())
    }
    const o = new THREE.InstancedMesh(cx.clod, m, list.length); list.forEach((q, i) => o.setMatrixAt(i, q)); o.receiveShadow = true; o.castShadow = true; this.add(o); this.own.push(m, o)
  }
  private furnish(c: Course, ci: number, B: Builder, bands: THREE.BufferGeometry[], rng: ReturnType<typeof makeRng>, cx: Ctx) {
    const gy = this.gy, at = (s: number, d: number, up = 0): V3 => { const p = c.pos(s, d); return [p.x, p.h + up, p.z] }, w = c.spec.width / 2 + 0.7, out = (d: number) => (d < 0 && !ci ? d - CLASSIC : d), near = (s: number) => Math.floor(s / c.step) % c.n, tooClose = (s: number, p: V3) => this.apart(c, near(s < 0 ? s + c.length : s), p[0], p[2]) < w + 1.7
    // bends: nets and banners on the outside, arrows at the entry
    let i = 0
    while (i < c.n) {
      if (Math.abs(c.curv[i]!) < 0.017) { i++; continue }
      const a = i, sign = Math.sign(c.curv[i]!); while (i < c.n && Math.sign(c.curv[i]!) === sign && Math.abs(c.curv[i]!) > 0.012) i++
      if ((i - a) * c.step < 14) continue
      const pts: V3[] = [], flush = () => { if (pts.length > 4) { bands.push(bannerBand(pts.slice(), 0.9, 5.2, rng.int(0, 7), 0.05)); for (const p of pts) B.beam([p[0], p[1] - 0.5, p[2]], [p[0], p[1] + 1.0, p[2]], 0.05, 0.05, '#d7dce1', { metal: 0.4 }) } pts.length = 0 }
      for (let k = a - 4; k <= i + 3; k += 2) { const s = k * c.step, p = at(s, out(sign * (w + 1.0)), 0.22); if (!this.inStadium(c, s) && !tooClose(s, p)) pts.push(p); else flush() } flush()
      if (c.grade[a]! < -0.03 && !tooClose(a * c.step, at(a * c.step - 6, out(sign * (w + 0.9))))) for (let q = 0; q < 3; q++) { const e = at(a * c.step + q * 5, out(sign * (w + 2.4))); B.beam([e[0], e[1] - 0.3, e[2]], [e[0], e[1] + 1.2, e[2]], 0.06, 0.06, '#5d656d'); B.box([e[0], e[1] + 1.5, e[2]], [0.1, 0.7, 1.1], q % 2 ? '#e7b21c' : '#1553b0', { rot: [0, c.pos(a * c.step, 0).heading + Math.PI / 2, 0] }) }
    }
    // edge poles and lights
    for (let s = 0; s < c.length; s += 25) { if (this.inStadium(c, s)) continue; for (const d of [-1, 1]) { const p = at(s, out(d * (w + 0.55))); if (tooClose(s, p)) continue; B.beam([p[0], p[1] - 0.4, p[2]], [p[0], p[1] + 1.25, p[2]], 0.045, 0.045, '#1f4f9c'); B.box([p[0], p[1] + 1.1, p[2]], [0.06, 0.22, 0.06], cx.accent) } }
    if (cx.lamps) for (let s = 30, k = 0; s < c.length; s += ci ? 62 : 44, k++) { const d = (k % 2 ? 1 : -1) * (w + 3.8), p = at(s, out(d)), g = gy(p[0], p[2]); if (this.inStadium(c, s) || tooClose(s, p)) continue; const q = at(s, d * 0.62); B.beam([p[0], g - 0.6, p[2]], [p[0], g + 7.6, p[2]], 0.17, 0.17, '#5d5346', { round: 6, taper: 0.7 }); B.beam([p[0], g + 7.4, p[2]], [q[0], g + 7.6, q[2]], 0.07, 0.07, '#7b838b', { metal: 0.6 }); B.box([q[0], g + 7.52, q[2]], [0.36, 0.14, 0.36], '#fff4dd', { glow: 1 }); this.lamps.push([q[0], g + 7.4, q[2]]) }
    // kilometre boards
    if (!ci) { const step = c.length > 2000 ? 500 : 250, vals = Array.from({ length: Math.ceil(c.length / step) - 1 }, (_, k) => (((k + 1) * step) / 1000).toFixed(step < 500 ? 2 : 1).replace('.', ',')), t = numberTexture(vals, '#0d2a55', '#ffffff'), m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide }), g = numberBoards(vals.map((_, k) => { const s = (k + 1) * step, p = at(s, w + 1.6), h = c.pos(s, 0).heading; B.beam([p[0], p[1] - 0.4, p[2]], [p[0], p[1] + 1.5, p[2]], 0.06, 0.06, '#dfe4e8'); return { i: k, p: [p[0], p[1] + 1.1, p[2]] as V3, yaw: h + Math.PI, w: 1.2, h: 0.9 } })); this.add(new THREE.Mesh(g, m)); this.own.push(t, m, g) }
    // spectators where the race is decided: climbs, bends, stadium entry
    for (let s = 0; s < c.length; s += 0.9) { const k = near(s), g = c.grade[k]!, hot = this.inStadium(c, s) ? 0 : (g > 0.06 ? 0.42 : 0.03) + (Math.abs(c.curv[k]!) > 0.02 ? 0.16 : 0) + (s > c.length - 260 || s < 240 ? 0.24 : 0); for (const d of [-1, 1]) if (rng.next() < hot * (Math.sin(s * 0.021 + d * 1.3) * 0.5 + 0.62)) { const p = at(s, out(d * (w + 3.7 + rng.next() * 2.4))); if (tooClose(s, p)) continue; this.seats.push({ p: [p[0], gy(p[0], p[2]) - 0.02, p[2]], yaw: 0, s: 1, snow: true }) } }
  }
  dispose() { for (const o of this.own) o.dispose(); this.wall.dispose() }
}
