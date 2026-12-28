import * as THREE from 'three'
import type { V3 } from './Builder.ts'

/** Fictional partners. No real company is shown anywhere in the game. */
export const SPONSORS: { name: string; bg: string; ink: string; sub?: string }[] = [
  { name: 'VARGEN', bg: '#14181d', ink: '#f2f4f6', sub: 'SKI' }, { name: 'LYSMARK', bg: '#f1f3f5', ink: '#12508f' }, { name: 'FIRNWERK', bg: '#a81f2b', ink: '#ffffff' }, { name: 'KORVA TIMING', bg: '#0f3d6b', ink: '#ffffff' },
  { name: 'HOLMGARD', bg: '#f1f3f5', ink: '#1a1d21', sub: '1887' }, { name: 'NORDIC ELITE', bg: '#1b2026', ink: '#d9dee4' }, { name: 'TARNQUELL', bg: '#0d6a63', ink: '#ffffff' }, { name: 'BRANDTAL', bg: '#e8b01e', ink: '#17191c' },
]
const FONT = "'Archivo Variable', Archivo, 'Helvetica Neue', Arial, sans-serif"
let banner: THREE.CanvasTexture | null = null
/** 8 partners in an atlas of 2 x 4 cells, each 512 x 96 */
export function bannerTexture(): THREE.CanvasTexture {
  if (banner) return banner
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const g = c.getContext('2d')!
  SPONSORS.forEach((s, i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 96; g.fillStyle = s.bg; g.fillRect(x, y, 512, 96); g.fillStyle = s.ink; g.textAlign = 'center'; g.textBaseline = 'middle'
    let px = 64; do { g.font = `900 ${px}px ${FONT}`; px -= 2 } while (g.measureText(s.name).width > (s.sub ? 340 : 430)); const w = g.measureText(s.name).width
    g.fillText(s.name, x + 256 - (s.sub ? 40 : 0), y + 51); if (s.sub) { g.font = `500 30px ${FONT}`; g.textAlign = 'left'; g.fillText(s.sub, x + 256 - 40 + w / 2 + 14, y + 53) }
    g.globalAlpha = 0.16; g.fillRect(x, y + 90, 512, 6); g.globalAlpha = 1
  })
  banner = new THREE.CanvasTexture(c); banner.colorSpace = THREE.SRGBColorSpace; banner.anisotropy = 8; return banner
}
/** Readable from both sides: back faces mirror the print inside its cell. */
export const bannerMaterial = () => {
  const m = new THREE.MeshStandardMaterial({ map: bannerTexture(), roughness: 0.65, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec2 bu = vMapUv, bdx = dFdx(vMapUv), bdy = dFdy(vMapUv); if (!gl_FrontFacing) bu.x = (floor(bu.x * 1.9999) + 1.0 - fract(bu.x * 1.9999)) * 0.5; diffuseColor *= textureGrad(map, bu, bdx, bdy);') }
  return m
}
/** Upright banner band along a polyline. Every `len` metres another partner. dir = which side the print faces. */
export function bannerBand(pts: V3[], height: number, len = 5.3, start = 0, lift = 0.05): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []; let k = start
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1], pts[i]![2] - pts[i - 1]![2]))
  const total = L.at(-1)!, n = Math.max(1, Math.round(total / len)), at = (s: number): V3 => { let i = 1; while (i < pts.length - 1 && L[i]! < s) i++; const t = (s - L[i - 1]!) / Math.max(1e-6, L[i]! - L[i - 1]!), a = pts[i - 1]!, b = pts[i]!; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] }
  for (let i = 0; i < n; i++) {
    const c = k++ % 8, u0 = (c % 2) * 0.5, v0 = 1 - (Math.floor(c / 2) + 1) / 4, S = 3
    for (let q = 0; q <= S; q++) { const p = at((total * (i + q / S)) / n), b = pos.length / 3; pos.push(p[0], p[1] + lift, p[2], p[0], p[1] + lift + height, p[2]); const u = u0 + (q / S) * 0.5; uv.push(u, v0 + 0.004, u, v0 + 0.246); if (q < S) idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g
}
/** Low A-shaped boards that separate the lanes. Cells: red event, blue timing partner, navy title, red place. */
export function laneBoardTexture(place: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d')!
  const cell = (i: number, bg: string, t: string, ink = '#ffffff') => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 128; g.fillStyle = bg; g.fillRect(x, y, 512, 128); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 88; do { g.font = `900 ${px}px ${FONT}`; px -= 3 } while (g.measureText(t).width > 460); g.fillText(t, x + 256, y + 70) }
  cell(0, '#c4122a', 'NORDIC CUP'); cell(1, '#1553b0', 'KORVA TIMING'); cell(2, '#0d1c33', 'NORDIC ELITE'); cell(3, '#c4122a', place.toUpperCase())
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
/** Rows of A-boards along straight lines. cells = order of prints. */
export function laneBoards(rows: { a: V3; b: V3; cells: number[] }[], len = 2.4, h = 0.62): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (const r of rows) {
    const dx = r.b[0] - r.a[0], dz = r.b[2] - r.a[2], L = Math.hypot(dx, dz), n = Math.max(1, Math.floor(L / (len + 0.12))), ux = dx / L, uz = dz / L
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) * (L / n), y = r.a[1] + (r.b[1] - r.a[1]) * (s / L), cx = r.a[0] + ux * s, cz = r.a[2] + uz * s, c = r.cells[i % r.cells.length]!, u0 = (c % 2) * 0.5, v0 = 1 - (Math.floor(c / 2) + 1) / 2
      for (const f of [-1, 1]) { const b = pos.length / 3, w = 0.27 * f, e = len / 2; for (const [q, t] of [[-e, 0], [e, 0], [-e, 1], [e, 1]] as const) { const o = w * (1 - t); pos.push(cx + ux * q - uz * o, y + t * h, cz + uz * q + ux * o) } const m = f > 0 ? [0, 1] : [1, 0]; uv.push(u0 + m[0]! * 0.5, v0 + 0.01, u0 + m[1]! * 0.5, v0 + 0.01, u0 + m[0]! * 0.5, v0 + 0.49, u0 + m[1]! * 0.5, v0 + 0.49); if (f > 0) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); else idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3) }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g
}
/** Header over the finish line, both sides. */
export function finishTexture(place: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 256; const g = c.getContext('2d')!, l = g.createLinearGradient(0, 0, 2048, 0); l.addColorStop(0, '#0d1c33'); l.addColorStop(0.5, '#16386b'); l.addColorStop(1, '#0d1c33'); g.fillStyle = l; g.fillRect(0, 0, 2048, 256)
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 190px ${FONT}`; g.fillText('ZIEL', 1024, 140); g.font = `800 66px ${FONT}`; g.fillText('NORDIC CUP', 420, 104, 560); g.fillText(place.toUpperCase(), 1628, 104, 560); g.globalAlpha = 0.75; g.font = `500 44px ${FONT}`; g.fillText('Nordische Kombination', 420, 172, 560); g.fillText('KORVA TIMING', 1628, 172, 560); g.globalAlpha = 1
  for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? '#0d1c33' : '#ffffff'; g.fillRect(i * 85.4, 232, 85.4, 24) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
/** Number boards: atlas with 0..15 -> values. */
export function numberTexture(values: (string | number)[], bg = '#f4f6f8', ink = '#14181d'): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!
  values.slice(0, 32).forEach((v, i) => { const x = (i % 8) * 128, y = Math.floor(i / 8) * 128; g.fillStyle = bg; g.fillRect(x, y, 128, 128); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 72; do { g.font = `800 ${px}px ${FONT}`; px -= 3 } while (g.measureText(String(v)).width > 114); g.fillText(String(v), x + 64, y + 68) })
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
export function numberBoards(items: { i: number; p: V3; yaw: number; w: number; h: number }[]): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (const it of items) { const c = Math.cos(it.yaw) * it.w / 2, s = Math.sin(it.yaw) * it.w / 2, b = pos.length / 3, u = (it.i % 8) / 8, v = 1 - (Math.floor(it.i / 8) + 1) / 4, [x, y, z] = it.p; pos.push(x - c, y, z + s, x + c, y, z - s, x - c, y + it.h, z + s, x + c, y + it.h, z - s); uv.push(u, v, u + 0.125, v, u, v + 0.25, u + 0.125, v + 0.25); idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g
}

export interface BoardRow { l: string; r?: string; bold?: boolean; color?: string }
/** Video wall in the stadium, repainted on demand. */
export class VideoWall {
  canvas = document.createElement('canvas'); tex: THREE.CanvasTexture; mesh: THREE.Mesh
  constructor(w: number, h: number) {
    this.canvas.width = 768; this.canvas.height = 432; this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: true, color: '#e6e6e6' })); this.draw('NORDIC ELITE', [])
  }
  draw(title: string, rows: BoardRow[], accent = '#b3202c') {
    const g = this.canvas.getContext('2d')!; g.fillStyle = '#0d1014'; g.fillRect(0, 0, 768, 432); g.fillStyle = accent; g.fillRect(0, 0, 768, 8); g.fillStyle = '#f3f5f7'; g.textBaseline = 'middle'; g.textAlign = 'left'
    if (!rows.length) { g.textAlign = 'center'; g.font = `900 84px ${FONT}`; g.fillText(title, 384, 216, 700) } else {
      g.font = `800 44px ${FONT}`; g.fillText(title, 34, 56, 700); rows.slice(0, 6).forEach((r, i) => { const y = 122 + i * 54; g.fillStyle = i % 2 ? '#0d1014' : '#171c22'; g.fillRect(20, y - 26, 728, 52); g.fillStyle = r.color ?? '#e9edf1'; g.font = `${r.bold ? 800 : 500} 34px ${FONT}`; g.textAlign = 'left'; g.fillText(r.l, 38, y, 500); if (r.r) { g.textAlign = 'right'; g.fillText(r.r, 730, y, 220) } })
    }
    this.tex.needsUpdate = true
  }
  dispose() { this.tex.dispose(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
