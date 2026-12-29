import * as THREE from 'three'
import type { V3 } from '../Builder.ts'

/** 0 = safety net with 5 cm meshes, 1 = glass, 2 = dense wind screen, 3 = heavy wind net with folds. */
export const NET = 0, PANE = 1, SCREEN = 2, SAIL = 3
const PARS = /* glsl */ `
varying vec4 vVeil; varying vec3 vVeilWp;
float meshLines(vec2 p, float pitch, float w) { vec2 q = p / pitch, aa = fwidth(q) + 0.0001, d = abs(fract(q + 0.5) - 0.5), l = smoothstep(vec2(w) + aa, vec2(w) * 0.4, d) * min(vec2(1.0), 1.4 * vec2(w) / aa); return max(l.x, l.y); }`
const ALPHA = /* glsl */ `#include <color_fragment>
  float kind = vVeil.z, sway = sin(vVeilWp.x * 0.7 + vVeilWp.z * 0.5) * 0.04;
  if (kind < 0.5) diffuseColor.a = meshLines(vVeil.xy, 0.09, 0.075) * 0.92;
  else if (kind < 1.5) { float joint = meshLines(vec2(vVeil.x, 0.75), 1.5, 0.008), rim = smoothstep(0.03, 0.0, vVeil.w); diffuseColor.a = max(0.16, max(joint * 0.75, rim * 0.6)); }
  else if (kind > 2.5) { float fold = 0.5 + 0.5 * sin(vVeil.x * 2.1 + sway * 8.0 + vVeil.y * 0.15); diffuseColor.rgb *= 0.74 + 0.4 * fold; diffuseColor.a = 0.8 + 0.1 * fold; }
  else { diffuseColor.a = 0.46 + 0.14 * meshLines(vVeil.xy + sway, 0.04, 0.2) + 0.12 * sin(vVeil.x * 1.57); }`
/** Material for everything one can look through: nets, glass parapets, wind screens. One draw call per hill. */
export function veilMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, roughness: 0.5 })
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 veil; varying vec4 vVeil; varying vec3 vVeilWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvVeil = veil; vVeilWp = (modelMatrix * vec4(position, 1.0)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + PARS).replace('#include <color_fragment>', ALPHA)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vVeil.z > 0.5 && vVeil.z < 1.5 ? 0.07 : 0.8;')
  }
  return m
}
/** Collects see-through surfaces of a hill. */
export class Veil {
  private pos: number[] = []; private veil: number[] = []; private col: number[] = []
  /** Upright band along a line, `low` and `high` above the line. */
  band(line: V3[], low: number, high: number, look: { kind: number; color: string }) {
    const c = new THREE.Color(look.color); let run = 0
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i]!, b = line[i + 1]!, len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), from = run, h = high - low; run += len
      const corner = (p: V3, y: number, x: number) => { this.pos.push(p[0], p[1] + (y ? high : low), p[2]); this.veil.push(x, y * h, look.kind, h - y * h); this.col.push(c.r, c.g, c.b) }
      corner(a, 0, from); corner(b, 0, run); corner(b, 1, run); corner(a, 0, from); corner(b, 1, run); corner(a, 1, from)
    }
    return this
  }
  /** Flat pane between four corners. */
  pane(a: V3, b: V3, c: V3, d: V3, look: { kind: number; color: string }) {
    const k = new THREE.Color(look.color), w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2])
    for (const [p, x, y] of [[a, 0, 0], [b, w, 0], [c, w, h], [a, 0, 0], [c, w, h], [d, 0, h]] as const) { this.pos.push(...p); this.veil.push(x, y, look.kind, h - y); this.col.push(k.r, k.g, k.b) }
    return this
  }
  build(material: THREE.Material): THREE.Mesh | null {
    if (!this.pos.length) return null
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('veil', new THREE.Float32BufferAttribute(this.veil, 4)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.computeVertexNormals()
    const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.renderOrder = 2; m.matrixAutoUpdate = false; return m
  }
}
