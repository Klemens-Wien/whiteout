import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lerp, smoothstep } from '../../sim/math.ts'
import { Builder, type V3 } from './Builder.ts'
import { cabin, floodMast, railing } from './stands.ts'
import { landHalf, type PlacedHill, type VenueGeo } from './geo.ts'
import { groomedMaterial, ribbon } from './groomed.ts'
import { bannerBand, numberBoards, numberTexture } from './signs.ts'
import { VideoWall } from './videoWall.ts'
import type { WorldTex } from './textures.ts'

/** snow = stands on the terrain itself and is set down on the drawn surface. */
export interface Seat { p: V3; yaw: number; s: number; snow?: true }
export interface HillContext { geo: VenueGeo; tex: WorldTex; structure: THREE.Material; banner: THREE.Material; accent: string; main: boolean }
export const TRACK_HALF = 1.3

/** A complete jumping hill in its own frame: origin = take-off edge, +z = flight direction, +x = athlete's left. */
export class HillModel extends THREE.Group {
  readonly placed: PlacedHill
  seats: Seat[] = []
  coaches: Seat[] = []
  flags: { p: V3; h: number }[] = []
  lamps: V3[] = []
  wall: VideoWall | null = null
  private snow: ReturnType<typeof groomedMaterial>
  private gate = new THREE.Group()
  private lights: THREE.MeshStandardMaterial[] = []
  private own: { dispose(): void }[] = []
  constructor(p: PlacedHill, cx: HillContext) {
    super()
    this.placed = p; this.position.set(p.x0, p.y0, p.z0); this.rotation.y = p.yaw ?? 0
    const { hill, spec } = p, co = p.cos ?? 1, si = p.sin ?? 0, ground = (x: number, z: number) => cx.geo.height(p.x0 + x * co + z * si, p.z0 - x * si + z * co) - p.y0
    const add = (g: THREE.BufferGeometry, m: THREE.Material, shadow = false) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; this.add(o); this.own.push(g); return o }

    // --- landing area ------------------------------------------------------------------------------
    const rows = []
    for (let u = 0; u <= hill.xEnd; u += u < hill.xU + 10 ? 1.5 : 2.5) rows.push({ x: 0, y: hill.landY(u) + 0.02, z: u, rx: 1, rz: 0, half: landHalf(p, u), s: hill.landDist(u) })
    this.snow = groomedMaterial(cx.tex, 'hill'); this.snow.u.uK.value = spec.k; this.snow.u.uHS.value = spec.hs; this.snow.u.uHalf.value = spec.trackWidth * 0.52
    add(ribbon(rows, 8, 1.4, 0.9), this.snow)

    const B = new Builder(), side = p.x0 < -20 ? -1 : 1, edge = (u: number, s: number, o = 0.6): V3 => [s * (landHalf(p, u) + o), hill.landY(u), u]
    this.inrun(B, p, cx, ground)

    // --- boards, nets and advertising along the landing area ----------------------------------------------
    const bands: THREE.BufferGeometry[] = []
    for (const s of [-1, 1]) {
      const pts: V3[] = []; for (let u = 6; u <= hill.xU + 24; u += 3) pts.push(edge(u, s))
      for (let i = 0; i < pts.length - 1; i++) B.beam([pts[i]![0], pts[i]![1] + 0.36, pts[i]![2]], [pts[i + 1]![0], pts[i + 1]![1] + 0.36, pts[i + 1]![2]], 0.06, 0.72, '#dfe5ea', { rough: 0.5 })
      const low: V3[] = []; for (let u = hill.xL + 4; u <= hill.xEnd - 14; u += 4) low.push(edge(u, s, 0.45))
      bands.push(bannerBand(low, 0.95, 5.1, s > 0 ? 0 : 3))
    }
    const arc: V3[] = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI, w = landHalf(p, hill.xEnd - 14) + 0.45; arc.push([Math.cos(a) * w, hill.landY(hill.xEnd - 4), hill.xEnd - 14 + Math.sin(a) * 14.6]) }
    bands.push(bannerBand(arc, 1.05, 5.1, 5)); add(mergeGeometries(bands)!, cx.banner); bands.forEach((b) => b.dispose())

    // --- distance boards ---------------------------------------------------------------------------------
    const first = Math.ceil((spec.k * 0.6) / 10) * 10, vals: number[] = []; for (let d = first; d <= spec.hs + 12; d += 10) vals.push(d)
    const nt = numberTexture(vals), nm = new THREE.MeshStandardMaterial({ map: nt, roughness: 0.6 }); this.own.push(nt, nm)
    const boards: Parameters<typeof numberBoards>[0] = []
    vals.forEach((d, i) => { const u = hill.xAtDist(d); for (const s of [-1, 1]) { const e = edge(u, s, 0.95); B.beam([e[0], e[1], e[2]], [e[0], e[1] + 1.5, e[2]], 0.07, 0.07, '#565d66', { metal: 0.6 }); boards.push({ i, p: [e[0], e[1] + 0.85, e[2] + 0.05], yaw: 0, w: 1.15, h: 0.8 }, { i, p: [e[0], e[1] + 0.85, e[2] - 0.05], yaw: Math.PI, w: 1.15, h: 0.8 }) } })
    add(numberBoards(boards), nm)

    // --- judges' tower, coaches' stand -----------------------------------------------------------------------
    { const u = hill.xK * 0.74, x = side * (landHalf(p, u) + 9), g = ground(x + side * 2, u + 3), base = Math.max(g, hill.landY(u) - 6) - 1
      B.box([x + side * 3, base + 5, u], [6.4, 13, 6.4], '#c9ced4', { rough: 0.85 })
      for (let i = 0; i < 4; i++) { const y = base + 3.4 + i * 2.75; B.box([x - side * 0.35, y, u], [1.2, 1.25, 5.9], '#1b2834', { rough: 0.12, metal: 0.55, glow: 0.05 }); B.box([x - side * 0.35, y + 0.85, u], [1.6, 0.28, 6.7], i === 3 ? cx.accent : '#eceff2', { rough: 0.5 }); for (let q = -2; q <= 2; q++) B.box([x - side * 0.95, y, u + q * 1.18], [0.1, 1.3, 0.1], '#8a9098', { metal: 0.6 }) }
      B.box([x + side * 3, base + 11.75, u], [7.6, 0.35, 7.4], '#3a4048', { rough: 0.5 }) }
    { const x = -side * 10.5, z0 = 4; const top = -spec.s + 0.5
      for (let i = 0; i < 4; i++) { const cxx = x - side * i * 1.15, y = top + i * 0.62; B.box([cxx, y - 0.12, z0 + 5], [1.15, 0.22, 11], '#8f7a5e', { rough: 0.9 }); for (const zz of [0, 5, 10]) B.beam([cxx, ground(cxx, z0 + zz) - 0.5, z0 + zz], [cxx, y - 0.2, z0 + zz], 0.16, 0.16, '#6b7078', { metal: 0.5 }); for (let q = 0; q < 5; q++) this.coaches.push({ p: [cxx, y, z0 + 0.9 + q * 2.1 + (i % 2) * 0.8], yaw: side * Math.PI / 2 - 0.35 * side, s: 1 }) }
      B.beam([x + side * 0.55, top + 1, z0], [x + side * 0.55, top + 1, z0 + 10.6], 0.06, 0.06, '#d2d7dc', { metal: 0.7 }); for (let q = 0; q <= 5; q++) B.beam([x + side * 0.55, top, z0 + q * 2.1], [x + side * 0.55, top + 1, z0 + q * 2.1], 0.05, 0.05, '#d2d7dc', { metal: 0.7 }) }

    // --- wind flags, floodlights ---------------------------------------------------------------------------------
    for (const f of [0.06, 0.24, 0.42, 0.6, 0.78, 0.96, 1.16]) for (const s of [-1, 1]) { const u = hill.xK * f, e = edge(u, s, 1.6), h = 3.4; B.beam([e[0], e[1] - 0.5, e[2]], [e[0], e[1] + h, e[2]], 0.06, 0.06, '#e2e6ea', { metal: 0.4 }); this.flags.push({ p: [e[0], e[1] + h, e[2]], h }) }
    const masts: [number, number][] = [[-p.topU * 0.55, 13], [hill.xK * 0.12, 17], [hill.xK * 0.72, 17], [hill.xU + 4, 20]]
    for (const [u, o] of masts) for (const s of [-1, 1]) {
      if (s === -side && u > hill.xK * 0.6 && u < hill.xK) { /* judge side keeps its mast */ }
      let lat = s * ((u > 0 ? landHalf(p, u) : 3) + o); for (let k = 0; k < 5 && this.crosses(cx.geo.hills, lat, u); k++) lat += s * 7
      if (this.crosses(cx.geo.hills, lat, u)) continue
      const g = ground(lat, u), surf = u > 0 ? hill.landY(u) : hill.inrun(-u).y, top = Math.max(g, surf) + 19
      this.lamps.push(floodMast(B, [lat, g, u], top + 3, [0, surf, u + 8]))
    }

    // --- stands around the out-run -----------------------------------------------------------------------------------
    const seat = (x: number, z: number, y: number, yaw: number) => this.seats.push({ p: [x, y, z], yaw, s: 1 })
    const zA = hill.xU - 8, zB = hill.xEnd - 6, len = zB - zA, zm = (zA + zB) / 2, rowsN = cx.main ? 17 : 6, T = 0.86, w0 = landHalf(p, zA + 40) + 5, y0 = hill.yEnd + 0.9
    for (const s of [-1, 1]) {
      B.box([s * (w0 - 0.75), y0 - 0.55, zm], [0.3, 1.9, len], '#b4b8bc', { rough: 0.9 }); railing(B, Array.from({ length: 9 }, (_, i): V3 => [s * (w0 - 0.75), y0 + 0.4, zA + (len * i) / 8]), 0.75)
      for (let i = 0; i < rowsN; i++) {
        const w = w0 + i * T, y = y0 + i * 0.42; B.box([s * w, y - 0.8, zm], [T, 1.6, len], i % 2 ? '#a3a7ab' : '#adb1b5', { rough: 0.92 })
        for (let q = 0; q < len / 0.56; q++) { const z = zA + 0.4 + q * 0.56; if ((z - zA) % 14.6 > 1.3) seat(s * w, z, y + 0.02, -s * Math.PI / 2) }
      }
      const wT = w0 + rowsN * T, yT = y0 + rowsN * 0.42; for (let k = 0; k <= len / 14.6; k++) B.beam([s * w0, y0 + 0.02, zA + 0.65 + k * 14.6], [s * wT, yT, zA + 0.65 + k * 14.6], 1.2, 0.08, '#c3c7cb', { rough: 0.9 })
      B.box([s * (wT - 0.2), yT - 0.2, zm], [0.16, 1.4, len], '#3b4754', { metal: 0.3, rough: 0.6 }); railing(B, Array.from({ length: 11 }, (_, i): V3 => [s * (wT - 0.2), yT + 0.5, zA + (len * i) / 10]), 0.6)
      for (let q = 0; q <= 8; q++) { const z = zA + (len * q) / 8, g = ground(s * wT, z); if (yT - g > 1) { B.beam([s * (wT - 0.4), g - 1, z], [s * (wT - 0.4), yT, z], 0.3, 0.3, '#5c646d', { metal: 0.5 }); B.beam([s * (wT - 0.4), g, z], [s * w0, y0, z], 0.2, 0.2, '#5c646d', { metal: 0.5 }) } }
      if (cx.main) for (let q = 0; q < 5; q++) { const z = zA + 6 + (len - 12) * (q / 4); B.beam([s * (wT + 0.4), yT - 1, z], [s * (wT + 0.4), yT + 7, z], 0.09, 0.09, '#dfe4e8', { metal: 0.5 }); this.flags.push({ p: [s * (wT + 0.4), yT + 7, z], h: 3 }) }
    }
    // --- video wall ----------------------------------------------------------------------------------------------------
    if (cx.main) {
      this.wall = new VideoWall(15, 8.44); const lat = side * (landHalf(p, zA) + 21), z = hill.xU - 16, y = Math.max(hill.landY(z), ground(lat, z)) + 8.5
      this.wall.mesh.position.set(lat, y, z); this.wall.mesh.rotation.y = -side * 0.5; this.add(this.wall.mesh)
      const c = Math.cos(-side * 0.5), sn = Math.sin(-side * 0.5); B.box([lat - sn * 0.35, y, z - c * 0.35], [15.8, 9.2, 0.5], '#22272d', { rot: [0, -side * 0.5, 0], rough: 0.5 })
      for (const q of [-5, 5]) B.beam([lat + c * q - sn * 0.5, ground(lat + c * q, z) - 1, z - sn * q - c * 0.5], [lat + c * q - sn * 0.5, y + 3, z - sn * q - c * 0.5], 0.5, 0.5, '#454b53', { metal: 0.6 })
    }
    const st = B.build(cx.structure); if (st) { this.add(st); this.own.push(st.geometry) }
    this.buildGate(cx); this.setGate(hill.gateDist(spec.baseGate))
  }

  /** Is this spot, given in the frame of this hill, on the track of a neighbouring hill? */
  private crosses(all: PlacedHill[], lat: number, u: number): boolean {
    const { placed: p } = this, co = p.cos ?? 1, si = p.sin ?? 0, x = p.x0 + lat * co + u * si, z = p.z0 - lat * si + u * co
    return all.some((o) => { if (o === p) return false; const dx = x - o.x0, dz = z - o.z0, a = dx * (o.cos ?? 1) - dz * (o.sin ?? 0), b = dx * (o.sin ?? 0) + dz * (o.cos ?? 1); return b > -o.topU - 5 && b < o.hill.xEnd + 8 && Math.abs(a) < (b > 0 ? landHalf(o, Math.min(b, o.hill.xEnd)) : 4) + 5 })
  }
  private inrun(B: Builder, p: PlacedHill, cx: HillContext, ground: (x: number, z: number) => number) {
    const { hill, spec } = p, style = spec.tower, top = hill.inrunLen + 9
    const st: { x: number; y: number; z: number; a: number; q: number }[] = []
    for (let q = 0; q <= top; q += q < 60 ? 1.5 : 4) { const r = hill.inrun(q); st.push({ x: 0, y: r.y, z: r.x, a: r.angle, q }) }
    // --- track surface with the two ice grooves -----------------------------------------------------------------------
    const c = document.createElement('canvas'); c.width = 512; c.height = 8; const g = c.getContext('2d')!, px = (m: number) => ((m + TRACK_HALF) / (2 * TRACK_HALF)) * 512
    g.fillStyle = '#e6ecf2'; g.fillRect(0, 0, 512, 8)
    for (const s of [-1, 1]) { const x0 = px(s * 0.15 - 0.066), x1 = px(s * 0.15 + 0.066), gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, '#3f566d'); gr.addColorStop(0.18, '#7e98b2'); gr.addColorStop(0.75, '#9fb8cf'); gr.addColorStop(1, '#dfe9f2'); g.fillStyle = gr; g.fillRect(x0, 0, x1 - x0, 8); g.fillStyle = '#2f6a57'; g.fillRect(px(s * 0.52 - 0.02), 0, 8, 8) }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.generateMipmaps = true
    const tm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.38, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); this.own.push(t, tm)
    const pos: number[] = [], uv: number[] = [], idx: number[] = []
    st.forEach((s, i) => { pos.push(-TRACK_HALF, s.y, s.z, TRACK_HALF, s.y, s.z); uv.push(0, s.q * 0.1, 1, s.q * 0.1); if (i) { const b = i * 2; idx.push(b - 2, b - 1, b, b - 1, b + 1, b) } })
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setIndex(idx); tg.computeVertexNormals()
    if (tg.getAttribute('normal').getY(0) < 0) { const a = tg.index!.array as Uint16Array; for (let i = 0; i < a.length; i += 3) { const q = a[i]!; a[i] = a[i + 1]!; a[i + 1] = q } tg.computeVertexNormals() }
    const track = new THREE.Mesh(tg, tm); track.receiveShadow = true; this.add(track); this.own.push(tg)

    // --- deck, side walls, stairs ---------------------------------------------------------------------------------------------
    const wood = style === 'wood' || style === 'natural', deckC = { concrete: '#b9bdc1', steel: '#8b939c', natural: '#a48a6a', wood: '#94764f', arch: '#d8dde2', twin: '#c2c4c5' }[style], thick = { concrete: 1.7, steel: 0.5, natural: 0.7, wood: 0.5, arch: 1.2, twin: 1.4 }[style]
    const W = 2.55, sec = (w: number, d: number): [number, number][] => [[-w, -0.03], [w, -0.03], [w, -0.35], [w * 0.62, -d], [-w * 0.62, -d], [-w, -0.35]]
    B.sweep(sec(W, thick), st.filter((_, i) => i % 2 === 0 || i === st.length - 1).map((s) => ({ p: [0, s.y, s.z] as V3, pitch: 0, sy: 0.7 + 0.3 * Math.min(1, s.q / 20) })), deckC, { rough: 0.85 })
    for (const s of [-1, 1]) {
      for (let i = 1; i < st.length; i++) { const a = st[i - 1]!, b = st[i]!; B.beam([s * 1.36, a.y + 0.2, a.z], [s * 1.36, b.y + 0.2, b.z], 0.08, 0.44, '#e9edf1', { rough: 0.5 }) }
      const rail = st.filter((_, i) => i % 3 === 0)
      for (let i = 1; i < rail.length; i++) { const a = rail[i - 1]!, b = rail[i]!, h = 1.05; B.beam([s * W, a.y + h, a.z], [s * W, b.y + h, b.z], 0.06, 0.06, wood ? '#7d6243' : '#cfd5da', { metal: wood ? 0 : 0.7 }); B.beam([s * W, a.y + h * 0.5, a.z], [s * W, b.y + h * 0.5, b.z], 0.04, 0.04, wood ? '#7d6243' : '#cfd5da', { metal: wood ? 0 : 0.7 }); B.beam([s * W, a.y - 0.1, a.z], [s * W, a.y + h, a.z], 0.06, 0.06, wood ? '#7d6243' : '#aeb5bc', { metal: wood ? 0 : 0.6 }) }
      for (let q = 8; q < top - 1; q += 0.75) { const r = hill.inrun(q); B.box([s * 1.95, r.y + 0.02, r.x], [1.05, 0.1, 0.3], '#7f868d', { rough: 0.9 }) }
    }
    // fir twigs along the last metres of the table; the blue line shows where a textbook push starts (0.3 s before the edge)
    const mark = { k70: 6.8, k90: 7.3, k120: 7.9, k140: 8.3 }[spec.id as 'k70'] ?? 7.6
    for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2), zz = -0.3 - (k / 16) * mark, y = hill.inrun(-zz).y; B.beam([s * (0.62 + (k % 4) * 0.05), y - 0.02, zz], [s * (0.72 + (k % 3) * 0.08), y + 0.28, zz - 0.15], 0.1, 0.03, '#1d3a26', { rough: 1 }) }
    { const y = hill.inrun(mark).y; for (const [x, w] of [[-0.85, 0.9], [0.85, 0.9], [0, 0.14]] as const) B.box([x, y + 0.012, -mark], [w, 0.012, 0.16], '#1550b4', { rough: 0.6 }) }
    // front face of the table
    B.box([0, -spec.s * 0.5 - 0.1, -0.16], [W * 2 + 1.4, spec.s + 0.2, 0.3], wood ? '#8b7150' : '#c5cbd1', { rough: 0.8 })

    // --- supports ---------------------------------------------------------------------------------------------------------------
    const at = (f: number) => { const r = hill.inrun(top * f); return { y: r.y, z: r.x, a: r.angle } }, tp = at(1), gTop = ground(0, tp.z)
    const pier = (f: number, w: number, d: number, col: string, flare = 1.5) => { const s = at(f), g = ground(0, s.z) - 2; if (s.y - thick - g < 2.4) return; B.sweep([[-w, 0], [w, 0], [w, 0], [-w, 0]].map(([x], i) => [x!, i < 2 ? -d : d] as [number, number]), [{ p: [0, 0, 0] }], col); B.beam([0, g, s.z], [0, s.y - thick * 0.9, s.z], w * 2, d * 2, col, { rough: 0.85 }); B.box([0, s.y - thick - 0.4, s.z], [w * 2 * flare, 0.9, d * 2.2], col) }
    const glass = '#16232f', frame = '#e9ecef', acc = cx.accent
    if (style === 'concrete') {
      pier(0.36, 0.8, 0.6, '#b4b8bc'); pier(0.62, 0.9, 0.7, '#b4b8bc')
      const zz = tp.z - 3.4, h = tp.y + 12, g0 = gTop - 3                                   // blade shaft that leans towards the valley
      const blade: [number, number][] = [[-3.2, -2.4], [3.2, -2.4], [3.8, 0], [2.2, 3.4], [-2.2, 3.4], [-3.8, 0]]
      const lev = (y: number, k: number, dz: number) => ({ y, k, dz }), L = [lev(g0, 1.35, -5), lev(lerp(g0, h, 0.4), 1.02, -2.2), lev(lerp(g0, h, 0.75), 0.92, -0.4), lev(h, 0.8, 1.2)]
      for (let i = 0; i < L.length - 1; i++) { const a = L[i]!, b = L[i + 1]!; this.prism(B, blade, a, b, zz, '#bcc0c3') }
      B.box([0, tp.y + 4.2, zz + 3.2], [11, 3.0, 8.4], glass, { rough: 0.08, metal: 0.65, glow: 0.12 }); for (const y of [2.5, 5.85]) B.box([0, tp.y + y, zz + 3.2], [11.9, 0.45, 9.3], frame, { rough: 0.45 })
      for (let i = -4; i <= 4; i++) B.box([i * 1.25, tp.y + 4.2, zz + 7.44], [0.09, 3, 0.1], '#9aa1a8', { metal: 0.6 })
      B.box([0, tp.y + 8.0, zz + 2.6], [8, 2.8, 6.6], glass, { rough: 0.08, metal: 0.65, glow: 0.12 }); B.box([0, tp.y + 9.6, zz + 2.6], [9.4, 0.4, 8], acc, { rough: 0.4 })
      B.beam([0, h, zz], [0, h + 9, zz], 0.22, 0.22, '#c7ccd1', { round: 6, taper: 0.4, metal: 0.6 })
    } else if (style === 'steel') {
      for (const s of [-1, 1]) for (let i = 6; i < st.length; i += 4) { const a = st[i - 4 < 0 ? 0 : i - 4]!, b = st[i]!; if (b.y - ground(0, b.z) < 3) continue; B.beam([s * 1.9, a.y - 2.7, a.z], [s * 1.9, b.y - 2.7, b.z], 0.2, 0.2, '#69727c', { metal: 0.6 }); B.beam([s * 1.9, a.y - 2.7, a.z], [s * 1.9, b.y - 0.4, b.z], 0.13, 0.13, '#69727c', { metal: 0.6 }); B.beam([s * 1.9, b.y - 2.7, b.z], [s * 1.9, b.y - 0.4, b.z], 0.13, 0.13, '#69727c', { metal: 0.6 }) }
      for (const f of [0.42, 0.68, 0.94]) { const s = at(f), g = ground(0, s.z); if (s.y - g > 5) { B.truss([-2.4, g - 1, s.z], [-1.7, s.y - 2.7, s.z], 1.5, '#7a838d', 0, 0.16); B.truss([2.4, g - 1, s.z], [1.7, s.y - 2.7, s.z], 1.5, '#7a838d', 0, 0.16) } }
      this.house(B, tp.y, tp.z, 7, 5.2, 5, '#5d6670', glass, acc)
    } else if (style === 'natural') {
      this.house(B, tp.y, tp.z, 8, 4.6, 6, '#8a6d49', glass, acc, true)
      for (const s of [-1, 1]) { const r = at(0.55); const g = ground(s * 6, r.z); cabin(B, [s * 6, Math.max(g + 0.9, r.y - 1.4), r.z], [3.6, 2.6, 4.4], { ground: g }) }
    } else if (style === 'wood') {
      for (let q = 12; q < top; q += 8) { const r = hill.inrun(q), g = ground(0, r.x); if (r.y - g < 1.5) continue; const w = 2.1 + (r.y - g) * 0.08; for (const s of [-1, 1]) { B.beam([s * w, g - 1, r.x], [s * 1.9, r.y - 0.3, r.x], 0.34, 0.34, '#7d6140', { rough: 1 }); B.beam([s * w, g, r.x], [-s * 1.9, r.y - 0.5, r.x], 0.18, 0.18, '#7d6140', { rough: 1 }) } const n = hill.inrun(Math.min(top, q + 8)); for (const s of [-1, 1]) B.beam([s * 2.05, g + 0.4, r.x], [s * 1.95, n.y - 0.5, n.x], 0.18, 0.18, '#7d6140', { rough: 1 }) }
      this.house(B, tp.y, tp.z, 6.6, 4.4, 5, '#8a6a43', glass, acc, true)
    } else if (style === 'arch') {
      pier(0.4, 0.7, 0.6, '#cfd4d9'); const s = at(0.72), H = s.y + 27, N = 22, half = 27, gz = s.z
      const P = (i: number): V3 => { const a = (i / N) * 2 - 1; return [a * half, lerp(ground(a * half, gz) - 2, H, 1 - a * a) * 1, gz - 3 + (1 - a * a) * 7] }
      for (let i = 0; i < N; i++) B.beam(P(i), P(i + 1), 1.5, 1.5, '#e4e8ec', { round: 10, metal: 0.35, rough: 0.35 })
      for (let i = 0; i < 9; i++) { const f = 0.5 + i * 0.055, r = at(f); for (const sd of [-1, 1]) { const q = P(Math.round(N / 2 + sd * (2 + i * 0.9))); B.beam([sd * 2.5, r.y + 0.2, r.z], q, 0.07, 0.07, '#f2f4f6', { metal: 0.7 }) } }
      B.beam([0, gTop - 2, tp.z - 1], [0, tp.y - 1, tp.z - 1], 4.6, 3.4, '#cfd4d9'); this.house(B, tp.y, tp.z, 9, 5.4, 6, '#d9dee2', glass, acc)
    } else {
      pier(0.34, 0.7, 0.6, '#aeb1b2'); pier(0.6, 0.8, 0.7, '#aeb1b2')
      for (const s of [-1, 1]) { B.beam([s * 6.4, gTop - 3, tp.z + 1], [s * 5.2, tp.y + 16, tp.z + 1], 3.1, 4.2, '#b3b5b5', { rough: 0.9 }); B.box([s * 6.0, (gTop + tp.y) / 2 + 4, tp.z + 3.2], [1.5, tp.y - gTop + 16, 0.3], glass, { rough: 0.1, metal: 0.6, glow: 0.1 }) }
      for (const [y, h] of [[2.6, 3.2], [8.2, 3.2], [13.6, 2.4]] as const) { B.box([0, tp.y + y + 0.9, tp.z + 0.6], [10.4, h, 5.4], glass, { rough: 0.08, metal: 0.65, glow: 0.12 }); B.box([0, tp.y + y + 0.9 + h / 2, tp.z + 0.6], [11.4, 0.4, 6.6], y > 10 ? acc : frame); B.box([0, tp.y + y + 0.9 - h / 2, tp.z + 0.6], [11.4, 0.4, 6.6], frame) }
      B.box([0, tp.y - 1, tp.z], [9.4, 0.9, 5.6], '#b3b5b5')
    }
  }
  private prism(B: Builder, sec: [number, number][], a: { y: number; k: number; dz: number }, b: { y: number; k: number; dz: number }, z: number, col: string) {
    const pos: number[] = [], m = sec.length, P = (l: typeof a, i: number): V3 => [sec[i % m]![0] * l.k, l.y, z + l.dz + sec[i % m]![1] * l.k]
    for (let i = 0; i < m; i++) { const p = P(a, i), q = P(a, i + 1), r = P(b, i), s = P(b, i + 1); pos.push(...p, ...r, ...q, ...q, ...r, ...s) }
    for (let i = 1; i < m - 1; i++) pos.push(...P(b, 0), ...P(b, i + 1), ...P(b, i))
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); (B as unknown as { push(g: THREE.BufferGeometry, c: string, r: number, m: number, e: number): void }).push(g, col, 0.88, 0, 0)
  }
  private house(B: Builder, y: number, z: number, w: number, h: number, d: number, wall: string, glass: string, acc: string, gable = false) {
    const zz = z - d / 2 + 0.6; for (const s of [-1, 1]) B.box([s * (w / 2 - 0.5), y + h / 2 - 0.3, zz], [1, h, d], wall, { rough: 0.85 }); B.box([0, y + h / 2 - 0.3, zz - d / 2 + 0.15], [w, h, 0.3], wall); B.box([0, y + h * 0.78, zz], [w, h * 0.36, d], wall, { rough: 0.85 })
    B.box([0, y + h * 0.76, zz + d / 2 + 0.04], [w * 0.82, h * 0.22, 0.1], glass, { rough: 0.1, metal: 0.6, glow: 0.25 }); B.box([0, y - 0.5, zz], [w + 1.4, 0.5, d + 1], '#7e858c')
    if (gable) for (const s of [-1, 1]) B.box([s * w * 0.27, y + h + 0.62, zz], [w * 0.66, 0.28, d + 1.6], '#4c4238', { rot: [0, 0, -s * 0.5] }); else B.box([0, y + h - 0.05, zz], [w + 1.4, 0.4, d + 1.8], acc, { rough: 0.45 })
  }
  private buildGate(cx: HillContext) {
    const B = new Builder(); B.beam([-1.75, 0.42, 0], [1.75, 0.42, 0], 0.2, 0.09, '#c8a06a', { rough: 0.7 }); for (const s of [-1, 1]) { B.box([s * 1.62, 0.2, 0], [0.12, 0.44, 0.3], '#59616a', { metal: 0.6 }); B.beam([s * 1.75, 0, 0.8], [s * 1.75, 1.9, 0.8], 0.08, 0.08, '#3a4047', { metal: 0.6 }); B.box([s * 1.75, 1.65, 0.8], [0.26, 0.86, 0.16], '#14181c', { rough: 0.4 }) }
    const m = B.build(cx.structure); if (m) { this.gate.add(m); this.own.push(m.geometry) }
    for (const [i, c] of ['#ff2a1e', '#ffb01e', '#2bff63'].entries()) { const lm = new THREE.MeshStandardMaterial({ color: '#111', emissive: c, emissiveIntensity: 0.05 }); this.lights.push(lm); this.own.push(lm); for (const s of [-1, 1]) for (const f of [-1, 1]) { const o = new THREE.Mesh(new THREE.CircleGeometry(0.095, 16), lm); o.position.set(s * 1.75, 1.92 - i * 0.27, 0.8 + f * 0.085); if (f < 0) o.rotation.y = Math.PI; this.gate.add(o) } }
    this.add(this.gate)
  }
  setGate(dist: number) { const r = this.placed.hill.inrun(dist); this.gate.position.set(0, r.y, r.x - 0.12) }
  setLight(n: 0 | 1 | 2) { this.lights.forEach((l, i) => { l.emissiveIntensity = i === n ? 3.2 : 0.05 }) }
  setBeat(d: number) { this.snow.u.uBeat.value = d }
  update(_t: number) { void smoothstep }
  dispose() { for (const o of this.own) o.dispose(); this.wall?.dispose() }
}
