import * as THREE from 'three'
import type { VenueGeo } from './geo.ts'
import { buildGlow } from './structure.ts'

const WALLS = ['#e9e4da', '#d8cfc0', '#8a6b4a', '#6f4f36', '#b9483a', '#e2ddd2', '#a98f6e', '#c9c4ba', '#7b2f2a', '#ded3b8'], h1 = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }
/** Every mapped building of the place as one mesh: walls with windows, snowed-in gable or flat roofs. */
export function buildHouses(geo: VenueGeo): THREE.Mesh | null {
  const list = geo.houses; if (!list.length) return null
  const P: number[] = [], C: number[] = [], U: number[] = [], col = new THREE.Color(), snow = new THREE.Color('#edf2f7')
  const quad = (a: number[], b: number[], c: number[], d: number[], k: THREE.Color, u: number[] | null, kind: number) => { const v = [a, b, c, a, c, d], q = u ? [[0, 0], [u[0]!, 0], [u[0]!, u[1]!], [0, 0], [u[0]!, u[1]!], [0, u[1]!]] : null; v.forEach((p, i) => { P.push(p[0]!, p[1]!, p[2]!); C.push(k.r, k.g, k.b); U.push(q ? q[i]![0]! : 0, q ? q[i]![1]! : 0, kind) }) }
  list.forEach((b, i) => {
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), L = b.len / 2, D = b.dep / 2, r = h1(i + b.len), w = (l: number, y: number, d: number) => [b.x + s * l + c * d, y, b.z + c * l - s * d]
    let g = 1e9; for (const [l, d] of [[-L, -D], [L, -D], [L, D], [-L, D]] as const) { const p = w(l, 0, d); g = Math.min(g, geo.height(p[0]!, p[2]!)) } g -= 0.6
    const gable = b.dep < 27 && b.h < 18, top = g + 0.6 + b.h * (gable ? 0.72 : 1), rise = gable ? Math.min(b.h * 0.5, D * (0.45 + r * 0.3)) : 0; col.set(WALLS[Math.floor(r * WALLS.length)]!).multiplyScalar(0.8 + 0.25 * h1(i * 3.3))
    const seed = 2 + Math.floor(r * 90), W = (a: [number, number], q: [number, number]) => { const n = Math.hypot(q[0] - a[0], q[1] - a[1]); quad(w(a[0], g, a[1]), w(q[0], g, q[1]), w(q[0], top, q[1]), w(a[0], top, a[1]), col, [n, top - g], seed) }
    W([-L, -D], [L, -D]); W([L, -D], [L, D]); W([L, D], [-L, D]); W([-L, D], [-L, -D])
    const o = gable ? 0.7 : 0.15, t = 0.42
    if (gable) {
      for (const e of [-L, L]) { const a = w(e, top, -D), q = w(e, top, D), m = w(e, top + rise, 0); for (const p of e < 0 ? [a, m, q] : [a, q, m]) { P.push(p[0]!, p[1]!, p[2]!); C.push(col.r * 0.9, col.g * 0.9, col.b * 0.9); U.push(0, 0, 1) } }
      const dy = (rise / D) * o, dark = new THREE.Color('#3b332d')
      for (const e of [-1, 1]) { const y0 = top - dy, a = w(-L - o, y0, e * (D + o)), q = w(L + o, y0, e * (D + o)), m = w(L + o, top + rise, 0), n = w(-L - o, top + rise, 0), up = (p: number[]) => [p[0]!, p[1]! + t, p[2]!]; quad(up(a), up(q), up(m), up(n), snow, null, 0); quad(a, q, m, n, dark, null, 1); quad(a, q, up(q), up(a), snow, null, 0); quad(q, m, up(m), up(q), snow, null, 0); quad(a, n, up(n), up(a), snow, null, 0) }
    } else { const y = top + t; quad(w(-L - o, y, -D - o), w(L + o, y, -D - o), w(L + o, y, D + o), w(-L - o, y, D + o), snow, null, 0); for (const [a, q] of [[[-L, -D], [L, -D]], [[L, -D], [L, D]], [[L, D], [-L, D]], [[-L, D], [-L, -D]]] as const) { const k = 1 + o / Math.max(L, D); quad(w(a[0] * k, top - 0.1, a[1] * k), w(q[0] * k, top - 0.1, q[1] * k), w(q[0] * k, y, q[1] * k), w(a[0] * k, y, a[1] * k), snow, null, 0) } }
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('wall', new THREE.Float32BufferAttribute(U, 3)); g.computeVertexNormals()
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide, shadowSide: THREE.BackSide })
  m.onBeforeCompile = (s) => {
    s.uniforms.uGlow = buildGlow
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 wall; varying vec3 vWall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = wall;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWall; uniform float uGlow; float kWin, kLit; float hw(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
        kWin = 0.0; kLit = 0.0;
        if (vWall.z > 1.5) { vec2 q = vec2(vWall.x / 2.9, (vWall.y - 0.5) / 2.9), ip = floor(q), f = fract(q); float aa = max(fwidth(q.x), fwidth(q.y)), far = 1.0 - smoothstep(0.25, 0.7, aa); vec2 b = smoothstep(vec2(0.27) - aa, vec2(0.27) + aa, f) * smoothstep(vec2(0.73, 0.76) + aa, vec2(0.73, 0.76) - aa, f);
          kWin = b.x * b.y * step(0.0, ip.y) * mix(0.0, 1.0, far) + (1.0 - far) * 0.2; float fr = smoothstep(vec2(0.22) - aa, vec2(0.22) + aa, f).x * smoothstep(0.78 + aa, 0.78 - aa, f.x) * smoothstep(0.2 - aa, 0.2 + aa, f.y) * smoothstep(0.81 + aa, 0.81 - aa, f.y) * far * step(0.0, ip.y);
          kLit = step(0.62, hw(vec3(ip, vWall.z))) * kWin; diffuseColor.rgb = mix(mix(diffuseColor.rgb * (0.9 + 0.1 * step(0.5, fract(vWall.y * 3.0))), vec3(0.86), fr * 0.7), vec3(0.05, 0.07, 0.09), kWin); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.9, 0.18, kWin);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1.0, 0.72, 0.4) * kLit * (0.06 + uGlow * 0.45);')
  }
  const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o
}
