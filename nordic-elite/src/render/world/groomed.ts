import * as THREE from 'three'
import { COURSE, GROOMED_BASE, GROOMED_NORMAL, GROOMED_PARS, HILL, LANDED } from './groomedShader.ts'
import { patchSnow } from './snow.ts'
import type { WorldTex } from './textures.ts'

/** Prepared snow. guv = (metres across, metres along). HILL adds distance lines, COURSE adds the direction of the groomer. */
export interface GroomedUniforms { uK: { value: number }; uHS: { value: number }; uBeat: { value: number }; uHalf: { value: number }; uFresh: { value: number }; uStop: { value: number } }
export function groomedMaterial(tex: WorldTex, kind: 'hill' | 'course'): THREE.MeshStandardMaterial & { u: GroomedUniforms } {
  const m = new THREE.MeshStandardMaterial({ color: kind === 'hill' ? '#eaf0f5' : '#e6ecf2', roughness: 0.74, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }) as THREE.MeshStandardMaterial & { u: GroomedUniforms }
  m.u = { uK: { value: -50 }, uHS: { value: -50 }, uBeat: { value: -50 }, uHalf: { value: 4 }, uFresh: { value: 0 }, uStop: { value: -50 } }
  m.customProgramCacheKey = () => 'groomed-' + kind          // same callback source for both kinds, so Three.js would share one program
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.u, { tSnow: { value: tex.snow }, tPrints: { value: tex.prints } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 guv; varying vec4 vG; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = guv; vWp = (modelMatrix * vec4(position, 1.0)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + GROOMED_PARS + (kind === 'hill' ? LANDED : '')).replace('#include <color_fragment>', '#include <color_fragment>' + GROOMED_BASE + (kind === 'hill' ? HILL : COURSE))
      .replace('#include <normal_fragment_maps>', GROOMED_NORMAL)
    if (kind === 'hill') s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(0.05, 0.85, 0.28) * line(vG.y, uBeat, 0.45) * on * 0.75;')
    patchSnow(s)
  }
  return m
}

/** Race trail: groomed surface, classic tracks on the left, ploughed snow berms on both sides. bl/br = height of the berms, cl = classic tracks. */
export function trail(rows: { x: number; y: number; z: number; rx: number; rz: number; half: number; s: number; bl: number; br: number; cl: number }[], extra: number, cols = 8): THREE.BufferGeometry {
  const L = -1, m = cols + 9, pos = new Float32Array(rows.length * m * 3), guv = new Float32Array(rows.length * m * 4), idx: number[] = [], h = (n: number) => { const q = Math.sin(n * 91.7) * 43758.5453; return q - Math.floor(q) }, wob = (s: number, k: number) => { const i = Math.floor(s / 1.7 + k * 31), f = s / 1.7 + k * 31 - i; return (h(i) * (1 - f) + h(i + 1) * f) * 0.75 + 0.42 + Math.sin(s * 0.13 + k) * 0.12 }
  rows.forEach((r, j) => { for (let i = 0; i < m; i++) {
    const n = j * m + i; let d: number, dy = 0, e = 1
    if (i < 4) { const q = 3 - i, o = [0.4, 1.05, 1.95, 3.3][q]!; d = L * (r.half + extra * r.cl + o); dy = q === 3 ? -0.55 - 0.3 * r.bl : [0.1, 0.4, 0.3][q]! * wob(r.s, q + 1) * r.bl } else if (i > m - 5) { const q = i - (m - 4), o = [0.4, 1.05, 1.95, 3.3][q]!; d = r.half + o; dy = q === 3 ? -0.55 - 0.3 * r.br : [0.1, 0.4, 0.3][q]! * wob(r.s, q + 7) * r.br }
    else { e = 0; d = i === 4 ? -(r.half + extra * r.cl) : ((i - 5) / (cols - 1)) * 2 * r.half - r.half }
    pos[n * 3] = r.x + r.rx * d; pos[n * 3 + 1] = r.y + dy; pos[n * 3 + 2] = r.z + r.rz * d; guv[n * 4] = d; guv[n * 4 + 1] = r.s; guv[n * 4 + 2] = e; guv[n * 4 + 3] = r.cl
    if (j < rows.length - 1 && i < m - 1) idx.push(n, n + m, n + 1, n + 1, n + m, n + m + 1)
  } })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('guv', new THREE.BufferAttribute(guv, 4)); g.setIndex(idx); g.computeVertexNormals()
  const nn = g.getAttribute('normal'); if (nn.getY(Math.floor(m * 10.5)) < 0) { const a = g.index!.array as Uint16Array | Uint32Array; for (let i = 0; i < a.length; i += 3) { const t = a[i]!; a[i] = a[i + 1]!; a[i + 1] = t } g.computeVertexNormals() }
  return g
}
/** Ribbon with rounded snow banks along the edges. rows: centre, right vector, half width, along coordinate. */
export function ribbon(rows: { x: number; y: number; z: number; rx: number; rz: number; half: number; s: number; bank?: number }[], cols = 8, bankW = 1.1, bankDrop = 0.7): THREE.BufferGeometry {
  const lat: [number, number, number][] = []                     // [unit offset, metre offset, drop]
  lat.push([-1, -bankW, -bankDrop], [-1, -bankW * 0.35, 0.10]); for (let i = 0; i <= cols; i++) lat.push([(i / cols) * 2 - 1, 0, 0]); lat.push([1, bankW * 0.35, 0.10], [1, bankW, -bankDrop])
  const m = lat.length, pos = new Float32Array(rows.length * m * 3), guv = new Float32Array(rows.length * m * 4), idx: number[] = []
  rows.forEach((r, j) => lat.forEach(([u, o, dy], i) => {
    const d = u * r.half + o, n = j * m + i
    pos[n * 3] = r.x + r.rx * d; pos[n * 3 + 1] = r.y + dy * (r.bank ?? 1); pos[n * 3 + 2] = r.z + r.rz * d; guv[n * 4] = d; guv[n * 4 + 1] = r.s; guv[n * 4 + 2] = o !== 0 ? 1 : 0; guv[n * 4 + 3] = 0
    if (j < rows.length - 1 && i < m - 1) idx.push(n, n + 1, n + m, n + 1, n + m + 1, n + m)
  }))
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('guv', new THREE.BufferAttribute(guv, 4)); g.setIndex(idx); g.computeVertexNormals()
  const nn = g.getAttribute('normal'); if (nn.getY(Math.floor(nn.count / 2)) < 0) { const a = g.index!.array as Uint16Array | Uint32Array; for (let i = 0; i < a.length; i += 3) { const t = a[i]!; a[i] = a[i + 1]!; a[i + 1] = t } g.computeVertexNormals() }
  return g
}
