import * as THREE from 'three'
import type { VenueGeo } from './geo.ts'
import type { WorldTex } from './textures.ts'
import { smoothstep } from '../../sim/math.ts'
import { terrainMaterial } from './ground.ts'

/** Axis positions, dense near the venue, growing cells outside. */
function axis(lo: number, hi: number, dense: [number, number], fine: number, grow: number) {
  const out: number[] = []; let x = dense[0], c = fine
  const left: number[] = []; while (x > lo) { left.push(x); c *= grow; x -= c } left.push(lo); out.push(...left.reverse())
  x = dense[0] + fine; while (x < dense[1]) { out.push(x); x += fine } c = fine
  while (x < hi) { out.push(x); c *= grow; x += c } out.push(hi); return out
}

export type Ground = (x: number, z: number) => number
export interface Terrain { near: THREE.Mesh; far: THREE.Mesh; mat: THREE.Material; ground: Ground }
function cellOf(axis: number[], v: number): number {
  let lo = 0, hi = axis.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (axis[m]! <= v) lo = m; else hi = m } return lo
}
/** Height of the drawn triangles. Whatever stands on the snow uses this: the exact height differs by up to 0.3 m between the grid points. */
function drawnGround(xs: number[], zs: number[], pos: Float32Array, beyond: Ground): Ground {
  const nx = xs.length, nz = zs.length, y = (n: number) => pos[n * 3 + 1]!
  return (x, z) => {
    if (x <= xs[0]! || x >= xs[nx - 1]! || z <= zs[0]! || z >= zs[nz - 1]!) return beyond(x, z)
    const i = cellOf(xs, x), j = cellOf(zs, z), u = (x - xs[i]!) / (xs[i + 1]! - xs[i]!), v = (z - zs[j]!) / (zs[j + 1]! - zs[j]!), n = j * nx + i, a = y(n), b = y(n + 1), c = y(n + nx), d = y(n + nx + 1)
    if ((i + j) & 1) return u + v <= 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d)
    return v >= u ? a + v * (c - a) + u * (d - c) : a + u * (b - a) + v * (d - b)
  }
}

export function buildTerrain(geo: VenueGeo, tex: WorldTex, fine: number, material?: THREE.Material): Terrain {
  const { look } = geo.venue, mat = material ?? terrainMaterial(tex, look.rock), { bounds: b } = geo, EDGE = 1000, f = Math.max(fine, fine * Math.sqrt(((b.x2 - b.x1) * (b.z2 - b.z1)) / 775000)), cx = (b.x1 + b.x2) / 2, cz = (b.z1 + b.z2) / 2, far0 = geo.bearing === null ? 7000 : 9900
  const mk = (pos: Float32Array, idx: Uint32Array, surf: Float32Array) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('surf', new THREE.BufferAttribute(surf, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g
  }
  const ox = geo.bearing === null ? 0 : cx, oz = geo.bearing === null ? 0 : cz, xs = axis(ox - EDGE, ox + EDGE, [b.x1, b.x2], f, 1.07), zs = axis(oz - EDGE, oz + EDGE, [b.z1, b.z2], f, 1.07), nx = xs.length, nz = zs.length
  const pos = new Float32Array(nx * nz * 3), surf = new Float32Array(nx * nz * 3), idx = new Uint32Array((nx - 1) * (nz - 1) * 6)
  let k = 0
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i]!, z = zs[j]!, h = geo.height(x, z), n = j * nx + i
    pos[n * 3] = x; pos[n * 3 + 1] = h - 0.32 * (1 - smoothstep(f * 0.6, f * 1.5, geo.courseDist(x, z).d)); pos[n * 3 + 2] = z
    const cl = geo.clear(x, z); surf[n * 3] = geo.trees(x, z, h) * smoothstep(3, 14, cl); surf[n * 3 + 1] = 1 - smoothstep(0, 9, cl); surf[n * 3 + 2] = 1 - smoothstep(8, 95, cl)
    if (i < nx - 1 && j < nz - 1) { const a = n, b = n + 1, c = n + nx, d = c + 1; idx.set((i + j) & 1 ? [a, c, b, b, c, d] : [a, c, d, a, d, b], k); k += 6 }
  }
  const near = new THREE.Mesh(mk(pos, idx, surf), mat); near.receiveShadow = true
  // far relief: polar grid with growing rings
  const seg = 288, R: number[] = []; let r = 880, step = 26; while (r < far0) { R.push(r); step *= 1.035; r += step } R.push(far0)
  const fp = new Float32Array(R.length * (seg + 1) * 3), fs = new Float32Array(R.length * (seg + 1) * 3), fi = new Uint32Array((R.length - 1) * seg * 6); k = 0
  R.forEach((rr, j) => { for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, x = ox + Math.sin(a) * rr, z = oz + Math.cos(a) * rr, h = geo.height(x, z), n = j * (seg + 1) + i
    fp[n * 3] = x; fp[n * 3 + 1] = h - (1 - smoothstep(900, 1050, rr)) * 14; fp[n * 3 + 2] = z; fs[n * 3] = geo.trees(x, z, h)
    if (j < R.length - 1 && i < seg) { fi.set([n, n + seg + 1, n + 1, n + 1, n + seg + 1, n + seg + 2], k); k += 6 }
  } })
  const far = new THREE.Mesh(mk(fp, fi, fs), mat); far.receiveShadow = false
  return { near, far, mat, ground: drawnGround(xs, zs, pos, geo.height) }
}
