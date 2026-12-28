import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)
export type V3 = [number, number, number]

/** Collects boxes, beams, tubes and strips with vertex colours into one draw call per material. */
export class Builder {
  parts: THREE.BufferGeometry[] = []
  origin = new THREE.Matrix4()
  private push(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, rough: number, metal: number, glow: number) {
    const n = g.getAttribute('position').count, c = new THREE.Color(color), col = new Float32Array(n * 3), s = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; s[i * 3] = rough; s[i * 3 + 1] = metal; s[i * 3 + 2] = glow }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('surf', new THREE.BufferAttribute(s, 3)); g.deleteAttribute('uv')
    g.applyMatrix4(this.origin); this.parts.push(g.index ? g.toNonIndexed() : g)
    return this
  }
  box(c: V3, size: V3, color: THREE.ColorRepresentation, o: { rot?: V3; rough?: number; metal?: number; glow?: number } = {}) {
    const g = new THREE.BoxGeometry(...size)
    if (o.rot) g.applyMatrix4(tmpM.makeRotationFromEuler(new THREE.Euler(...o.rot, 'YXZ')))
    g.translate(...c); return this.push(g, color, o.rough ?? 0.8, o.metal ?? 0, o.glow ?? 0)
  }
  /** Beam with a rectangular or round section between two points. */
  beam(a: V3, b: V3, w: number, h: number, color: THREE.ColorRepresentation, o: { round?: number; rough?: number; metal?: number; taper?: number; glow?: number } = {}) {
    v1.set(...a); v2.set(...b); const len = v1.distanceTo(v2)
    const g = o.round ? new THREE.CylinderGeometry(w / 2 * (o.taper ?? 1), w / 2, len, o.round, 1) : new THREE.BoxGeometry(w, len, h)
    v2.sub(v1).normalize(); tmpQ.setFromUnitVectors(UP, v2)
    if (!o.round && Math.abs(v2.y) < 0.999) { const z = v2.clone(), x = new THREE.Vector3().crossVectors(UP, z).normalize(), y = new THREE.Vector3().crossVectors(z, x); tmpM.makeBasis(x, z, y.negate()); tmpQ.setFromRotationMatrix(tmpM) }
    v1.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); g.applyMatrix4(tmpM.compose(v1, tmpQ, one))
    return this.push(g, color, o.rough ?? 0.6, o.metal ?? 0, o.glow ?? 0)
  }
  /** Sweeps a closed polygon section (x, y) along stations; every station gives a centre and an up tilt. */
  sweep(section: [number, number][], stations: { p: V3; scale?: number; pitch?: number; sx?: number; sy?: number }[], color: THREE.ColorRepresentation, o: { rough?: number; metal?: number; caps?: boolean; glow?: number } = {}) {
    const m = section.length, pos: number[] = []
    const at = (s: (typeof stations)[number], k: number): V3 => { const [x, y] = section[k % m]!, a = s.pitch ?? 0, yy = y * (s.sy ?? s.scale ?? 1); return [s.p[0] + x * (s.sx ?? s.scale ?? 1), s.p[1] + yy * Math.cos(a), s.p[2] + yy * Math.sin(a)] }
    for (let i = 0; i < stations.length - 1; i++) for (let k = 0; k < m; k++) { const a = at(stations[i]!, k), b = at(stations[i]!, k + 1), c = at(stations[i + 1]!, k), d = at(stations[i + 1]!, k + 1); pos.push(...a, ...c, ...b, ...b, ...c, ...d) }
    if (o.caps !== false) for (const [s, f] of [[stations[0]!, 1], [stations.at(-1)!, -1]] as const) for (let k = 1; k < m - 1; k++) { const a = at(s, 0), b = at(s, k), c = at(s, k + 1); pos.push(...(f > 0 ? [...a, ...b, ...c] : [...a, ...c, ...b])) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals()
    return this.push(g, color, o.rough ?? 0.8, o.metal ?? 0, o.glow ?? 0)
  }
  /** Truss between two points: chords plus zigzag diagonals. */
  truss(a: V3, b: V3, size: number, color: THREE.ColorRepresentation, seg = 0, thick = 0.1) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), d = B.clone().sub(A).normalize(), n = seg || Math.max(2, Math.round(L / (size * 1.3)))
    const x = Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3().crossVectors(UP, d).normalize(), y = new THREE.Vector3().crossVectors(d, x).normalize(), s = size / 2
    const c = (i: number, k: number): V3 => { const t = A.clone().addScaledVector(d, (L * i) / n).addScaledVector(x, k & 1 ? s : -s).addScaledVector(y, k & 2 ? s : -s); return [t.x, t.y, t.z] }
    for (let k = 0; k < 4; k++) this.beam(c(0, k), c(n, k), thick, thick, color, { metal: 0.5, rough: 0.5 })
    for (let i = 0; i < n; i++) for (const [p, q] of [[0, 1], [2, 3], [0, 2], [1, 3]] as const) this.beam(c(i, i % 2 ? p : q), c(i + 1, i % 2 ? q : p), thick * 0.6, thick * 0.6, color, { metal: 0.5, rough: 0.5 })
    return this
  }
  build(material: THREE.Material, shadow = true): THREE.Mesh | null {
    if (!this.parts.length) return null
    const g = mergeGeometries(this.parts)!; for (const p of this.parts) p.dispose(); this.parts = []
    const m = new THREE.Mesh(g, material); m.castShadow = shadow; m.receiveShadow = true; m.matrixAutoUpdate = false
    return m
  }
}
export const buildGlow = { value: 0 }
/** Painted and raw structure material: roughness, metalness and light come from the vertices, weathering from noise. */
export function structureMaterial(noise: THREE.Texture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    s.uniforms.tN = { value: noise }; s.uniforms.uGlow = buildGlow
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 surf; varying vec3 vSurf; varying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf; vWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSurf; varying vec3 vWp; varying vec3 vWn; uniform sampler2D tN; uniform float uGlow;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 wn = normalize(vWn); vec2 wuv = abs(wn.y) > 0.6 ? vWp.xz : vec2(abs(wn.x) > abs(wn.z) ? vWp.z : vWp.x, vWp.y);
        float gr = texture2D(tN, wuv * 0.11).b, st = texture2D(tN, vec2(wuv.x * 0.35, wuv.y * 0.02)).b; diffuseColor.rgb *= mix(1.0, 0.72 + 0.5 * gr, 0.6 * vSurf.x) * mix(1.0, 0.84 + 0.28 * st, vSurf.x * (1.0 - vSurf.y));
        float sn = smoothstep(0.72, 0.9, wn.y + (gr - 0.5) * 0.35) * (1.0 - step(0.5, vSurf.z)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.95), sn);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vSurf.x, 0.95, sn);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y * (1.0 - sn);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vSurf.z * (0.35 + uGlow);')
  }
  return m
}
