import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Course } from '../../sim/course.ts'
import { makeRng } from '../../sim/rng.ts'
import { NATIONS } from '../../data/nations.ts'
import { Builder, type V3 } from './Builder.ts'
import type { VenueGeo } from './geo.ts'
import { groomedMaterial, ribbon } from './groomed.ts'
import type { Seat } from './HillModel.ts'
import { bannerBand, numberBoards, numberTexture, VideoWall } from './signs.ts'
import type { WorldTex } from './textures.ts'

/** Loops, stadium, start/finish gantry, boards and trackside people. World frame. */
export class CourseModel extends THREE.Group {
  seats: Seat[] = []
  flags: { p: V3; cell: number; w: number; h: number }[] = []
  lamps: V3[] = []
  wall: VideoWall
  ribbons: THREE.Mesh[] = []
  private own: { dispose(): void }[] = []
  constructor(geo: VenueGeo, cx: { tex: WorldTex; structure: THREE.Material; banner: THREE.Material; accent: string; lamps: boolean }) {
    super()
    const B = new Builder(), rng = makeRng(21), bands: THREE.BufferGeometry[] = [], gy = geo.height
    geo.courses.forEach((c, ci) => {
      const rows = [], w = c.spec.width / 2 + 0.7
      for (let i = 0; i <= c.n; i++) { const k = i % c.n, hd = c.heading[k]!; rows.push({ x: c.x[k]!, y: c.h[k]! + (ci ? 0.0 : 0.02), z: c.z[k]!, rx: -Math.cos(hd), rz: Math.sin(hd), half: w, s: i * c.step, bank: 1 }) }
      const mat = groomedMaterial(cx.tex, 'course'); mat.u.uHalf.value = w; if (ci) { mat.polygonOffsetFactor = -0.5; mat.polygonOffsetUnits = -1 }
      const g = ribbon(rows, 8, 1.5, 1.1), m = new THREE.Mesh(g, mat); m.receiveShadow = true; this.add(m); this.ribbons.push(m); this.own.push(g, mat)
      this.furnish(c, ci, B, bands, geo, rng, cx)
    })
    // --- stadium: gantry over the finish, lanes, tribune, huts ------------------------------------------------------
    const z0 = 40, half = geo.courses[0]!.spec.width / 2
    for (const x of [0, 1.2]) for (const s of [-1, 1]) B.beam([x * 1.4 - 0.7, -0.3, z0 + s * (half + 1.6)], [x * 1.4 - 0.7, 6.2, z0 + s * (half + 1.6)], 0.32, 0.32, '#d8dde2', { metal: 0.6, rough: 0.35 })
    B.truss([0.15, 6.5, z0 - half - 1.9], [0.15, 6.5, z0 + half + 1.9], 0.9, '#cfd5db', 9, 0.1)
    for (const s of [-1, 1]) bands.push(bannerBand([[0.15 + s * 0.62, 6.0, z0 - s * (half + 0.6)], [0.15 + s * 0.62, 6.0, z0 + s * (half + 0.6)]], 1.15, half * 2 + 1.2, 5, 0))
    const paint = new THREE.MeshStandardMaterial({ color: '#b01224', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); this.own.push(paint)
    const lines = [[0, 0.35], [-8.5, 0.12], [-17, 0.12]].map(([x, w]) => new THREE.PlaneGeometry(w!, half * 2 + 1).rotateX(-Math.PI / 2).translate(x!, gy(x!, z0) + 0.17, z0)); const lg = mergeGeometries(lines)!; const lm = new THREE.Mesh(lg, paint); lm.receiveShadow = true; this.add(lm); this.own.push(lg)
    bands.push(bannerBand([[-62, 0.1, z0 - half - 2.3], [64, 0.1, z0 - half - 2.3]], 0.95, 5.2, 1), bannerBand([[66, 0.1, z0 + half + 2.3], [-64, 0.1, z0 + half + 2.3]], 0.95, 5.2, 4))
    // tribune south of the straight, looking at the hill
    for (let i = 0; i < 12; i++) { const z = z0 + half + 4.6 + i * 0.95, y = 0.5 + i * 0.46; B.box([-8, y - 0.8, z], [92, 1.6, 0.95], i % 2 ? '#aab1b9' : '#b7bdc4', { rough: 0.9 }); for (let q = 0; q < 92 / 0.62; q++) if (Math.abs(((q * 0.62 + 4) % 23) - 11.5) < 10.6) this.seats.push({ p: [-54 + q * 0.62, y + 0.02, z], yaw: Math.PI, s: 1 }) }
    { const z = z0 + half + 16.8; B.box([-8, 4, z], [92, 9, 0.4], '#59626b', { metal: 0.3, rough: 0.6 }); B.box([-8, 9.6, z - 4.6], [94, 0.28, 11.6], '#cbd1d7', { metal: 0.4, rough: 0.4, rot: [0.09, 0, 0] }); for (let i = 0; i <= 8; i++) { B.beam([-54 + i * 11.5, 0, z + 0.4], [-54 + i * 11.5, 9.6, z - 0.2], 0.42, 0.42, '#78818a', { metal: 0.6 }); B.beam([-54 + i * 11.5, 8.6, z], [-54 + i * 11.5, 10, z - 9.6], 0.24, 0.3, '#78818a', { metal: 0.6 }) } bands.push(bannerBand([[38, 8.35, z - 10.35], [-54, 8.35, z - 10.35]], 1.1, 6.1, 2, 0)) }
    // huts and team area
    for (let i = 0; i < 9; i++) { const x = 62 + i * 6.4, z = 57 + (i % 2) * 0.6, y = gy(x, z); if (geo.courseDist(x, z).d < 4) continue; B.box([x, y + 1.3, z], [5.6, 2.6, 2.7], ['#e7eaed', '#dfe3e6', cx.accent][i % 3]!, { rough: 0.6 }); B.box([x, y + 1.45, z - 1.36], [1.6, 1, 0.06], '#1b2a38', { rough: 0.15, metal: 0.4, glow: 0.12 }) }
    for (let i = 0; i < 14; i++) { const x = -62 + i * 9.4, z = z0 - half - 6.5; B.beam([x, 0, z], [x, 7.4, z], 0.1, 0.1, '#e3e7eb', { metal: 0.6 }); this.flags.push({ p: [x, 7.3, z], cell: i % NATIONS.length, w: 1.9, h: 1.2 }) }
    for (const [x, z] of [[-70, 30], [70, 30], [-70, 64], [70, 66], [0, 27]] as const) { const y = gy(x, z); B.beam([x, y - 1, z], [x, y + 17, z], 0.5, 0.5, '#7d858e', { round: 8, taper: 0.55, metal: 0.65 }); for (let i = 0; i < 6; i++) B.box([x - 1.6 + (i % 3) * 1.6, y + 16.8 + Math.floor(i / 3) * 0.9, z + (z < 40 ? 0.25 : -0.25)], [1.1, 0.66, 0.2], '#fff6e4', { glow: 1, rough: 0.3 }); this.lamps.push([x, y + 17.2, z + (z < 40 ? 0.4 : -0.4)]) }
    this.wall = new VideoWall(11, 6.2); this.wall.mesh.position.set(47, 7.3, 26.5); this.wall.mesh.rotation.y = -0.45; this.add(this.wall.mesh); B.box([47 + 0.2, 7.3, 26.5 - 0.4], [11.7, 6.9, 0.5], '#22272d', { rot: [0, -0.45, 0], rough: 0.5 }); for (const q of [-4, 4]) B.beam([47 + q * 0.9, -0.5, 25.8 + q * 0.43], [47 + q * 0.9, 5, 25.8 + q * 0.43], 0.4, 0.4, '#454b53', { metal: 0.6 })
    const bg = mergeGeometries(bands)!; bands.forEach((b) => b.dispose()); const bm = new THREE.Mesh(bg, cx.banner); bm.castShadow = true; bm.receiveShadow = true; this.add(bm); this.own.push(bg)
    const st = B.build(cx.structure); if (st) { this.add(st); this.own.push(st.geometry) }
  }
  private furnish(c: Course, ci: number, B: Builder, bands: THREE.BufferGeometry[], geo: VenueGeo, rng: ReturnType<typeof makeRng>, cx: { accent: string; lamps: boolean }) {
    const at = (s: number, d: number, up = 0): V3 => { const p = c.pos(s, d); return [p.x, p.h + up, p.z] }, w = c.spec.width / 2 + 0.7, inStadium = (s: number) => { const p = c.pos(s, 0); return Math.abs(p.x) < 72 && p.z < 60 }
    const other = geo.courses[1 - ci], tooClose = (p: V3) => { if (!other) return false; for (let i = 0; i < other.n; i += 2) if ((other.x[i]! - p[0]) ** 2 + (other.z[i]! - p[2]) ** 2 < (other.spec.width / 2 + 1.6) ** 2) return true; return false }
    // bends: nets and banners on the outside, arrows at the entry
    let i = 0
    while (i < c.n) {
      if (Math.abs(c.curv[i]!) < 0.017) { i++; continue }
      const a = i, sign = Math.sign(c.curv[i]!); while (i < c.n && Math.sign(c.curv[i]!) === sign && Math.abs(c.curv[i]!) > 0.012) i++
      if ((i - a) * c.step < 14) continue
      const pts: V3[] = []; for (let k = a - 4; k <= i + 3; k += 2) { const p = at(k * c.step, sign * (w + 1.0), 0); if (!inStadium(k * c.step) && !tooClose(p)) pts.push(p); else if (pts.length > 4) break }
      if (pts.length > 4) { bands.push(bannerBand(pts, 0.9, 5.2, rng.int(0, 7), 0.05)); for (const p of pts) B.beam([p[0], p[1] - 0.5, p[2]], [p[0], p[1] + 1.0, p[2]], 0.05, 0.05, '#d7dce1', { metal: 0.4 }) }
      const fall = c.grade[a]! < -0.03; if (fall) { const p = at(a * c.step - 6, sign * (w + 0.9)); if (!tooClose(p)) for (let q = 0; q < 3; q++) { const e = at(a * c.step + q * 5, sign * (w + 1.9)); B.box([e[0], e[1] + 1.5, e[2]], [0.1, 0.7, 1.1], q % 2 ? '#e7b21c' : cx.accent, { rot: [0, c.pos(a * c.step, 0).heading + Math.PI / 2, 0] }) } }
    }
    // edge poles and lights
    for (let s = 0; s < c.length; s += 25) { if (inStadium(s)) continue; for (const d of [-1, 1]) { const p = at(s, d * (w + 0.45)); if (tooClose(p)) continue; B.beam([p[0], p[1] - 0.4, p[2]], [p[0], p[1] + 1.15, p[2]], 0.045, 0.045, '#1f4f9c'); B.box([p[0], p[1] + 1.0, p[2]], [0.06, 0.22, 0.06], cx.accent) } }
    if (cx.lamps) for (let s = 30, k = 0; s < c.length; s += ci ? 62 : 44, k++) { const d = (k % 2 ? 1 : -1) * (w + 3.4), p = at(s, d), g = geo.height(p[0], p[2]); if (inStadium(s) || tooClose(p)) continue; const q = at(s, d * 0.62); B.beam([p[0], g - 0.6, p[2]], [p[0], g + 7.6, p[2]], 0.17, 0.17, '#5d5346', { round: 6, taper: 0.7 }); B.beam([p[0], g + 7.4, p[2]], [q[0], g + 7.6, q[2]], 0.07, 0.07, '#7b838b', { metal: 0.6 }); B.box([q[0], g + 7.52, q[2]], [0.36, 0.14, 0.36], '#fff4dd', { glow: 1 }); this.lamps.push([q[0], g + 7.4, q[2]]) }
    // kilometre boards
    if (!ci) { const vals = ['0,5', '1,0', '1,5', '2,0'], t = numberTexture(vals, cx.accent, '#ffffff'), m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide }), g = numberBoards(vals.map((_, k) => { const s = (k + 1) * 500, p = at(s, w + 1.6), h = c.pos(s, 0).heading; B.beam([p[0], p[1] - 0.4, p[2]], [p[0], p[1] + 1.5, p[2]], 0.06, 0.06, '#dfe4e8'); return { i: k, p: [p[0], p[1] + 1.1, p[2]] as V3, yaw: h + Math.PI, w: 1.2, h: 0.9 } })); this.add(new THREE.Mesh(g, m)); this.own.push(t, m, g) }
    // spectators where the race is decided: climbs, bends, stadium entry
    for (let s = 0; s < c.length; s += 1.1) { const k = Math.floor(s / c.step) % c.n, g = c.grade[k]!, hot = inStadium(s) ? 0 : (g > 0.06 ? 0.34 : 0.03) + (Math.abs(c.curv[k]!) > 0.02 ? 0.16 : 0) + (s > c.length - 260 || s < 240 ? 0.24 : 0); for (const d of [-1, 1]) if (rng.next() < hot * (Math.sin(s * 0.021 + d * 1.3) * 0.5 + 0.62)) { const p = at(s, d * (w + 1.9 + rng.next() * 2.2)); if (tooClose(p)) continue; this.seats.push({ p: [p[0], geo.height(p[0], p[2]) - 0.02, p[2]], yaw: 0, s: 1 }) } }
  }
  dispose() { for (const o of this.own) o.dispose(); this.wall.dispose() }
}
