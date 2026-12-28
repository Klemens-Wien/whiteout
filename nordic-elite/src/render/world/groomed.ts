import * as THREE from 'three'
import type { WorldTex } from './textures.ts'

/** Prepared snow. guv = (metres across, metres along). HILL adds distance lines, COURSE adds the direction of the groomer. */
export interface GroomedUniforms { uK: { value: number }; uHS: { value: number }; uBeat: { value: number }; uHalf: { value: number }; uFresh: { value: number } }
export function groomedMaterial(tex: WorldTex, kind: 'hill' | 'course'): THREE.MeshStandardMaterial & { u: GroomedUniforms } {
  const m = new THREE.MeshStandardMaterial({ color: kind === 'hill' ? '#e6edf4' : '#dde6ef', roughness: 0.74, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }) as THREE.MeshStandardMaterial & { u: GroomedUniforms }
  m.u = { uK: { value: -50 }, uHS: { value: -50 }, uBeat: { value: -50 }, uHalf: { value: 4 }, uFresh: { value: 0 } }
  m.customProgramCacheKey = () => 'groomed-' + kind          // same callback source for both kinds, so Three.js would share one program
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.u, { tSnow: { value: tex.snow } })
    s.defines = { ...s.defines, ...(kind === 'hill' ? { HILL: 1 } : { COURSE: 1 }) }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 guv; varying vec4 vG; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = guv; vWp = (modelMatrix * vec4(position, 1.0)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vG; varying vec3 vWp; uniform sampler2D tSnow; uniform float uK, uHS, uBeat, uHalf, uFresh; vec2 nAdd;
      float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
      // ski edges of everybody who skated here before: x = groove, y = thrown-up rim, z = side of the groove wall
      vec3 skateMarks(vec2 p, float half_) {
        float aw = max(fwidth(p.x), 0.004) + fwidth(p.y) * 0.24, fade = 1.0 - smoothstep(0.05, 0.22, aw); vec3 r = vec3(0.0); if (fade < 0.01) return r;
        for (int i = 0; i < 6; i++) { float k = float(i), sg = i < 3 ? 1.0 : -1.0, L = 5.2 + k * 0.43, q = p.y / L + k * 0.37, c = floor(q), f = fract(q), e = h1(c * 1.7 + k * 13.1); if (e > 0.82) continue;
          float x0 = (h1(c + k * 7.7) - 0.5) * (half_ * 2.0 - 3.4), slope = 0.19 + 0.12 * h1(c * 3.1 + k), xl = x0 + sg * (0.12 + slope * f * L * 0.8), d = p.x - xl, on = smoothstep(0.0, 0.05, f) * smoothstep(0.82, 0.7, f) * step(abs(xl), half_ - 0.3), w = 0.032;
          float g = smoothstep(w + aw, max(w - aw, 0.0), abs(d)) * min(1.0, w * 2.6 / aw); r.x = max(r.x, g * on); r.y = max(r.y, smoothstep(0.05 + aw, 0.0, abs(d - sg * 0.085)) * on * min(1.0, 0.09 / aw)); r.z += g * on * sign(d); }
        return r * fade; }
      float line(float x, float at, float w) { float aa = max(fwidth(x), 0.004); return smoothstep(w * 0.5 + aa, w * 0.5 - aa * 0.2, abs(x - at)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dist = length(vWp - cameraPosition), nf = 1.0 - smoothstep(10.0, 60.0, dist); vec3 a = texture2D(tSnow, vWp.xz * 0.41).rgb, b = texture2D(tSnow, vWp.xz * 0.037).rgb;
        float fw = fwidth(vG.x) + fwidth(vG.y) * 0.3, cf = 1.0 - smoothstep(0.014, 0.05, fw), kEdge = vG.z;
        nAdd = (a.xy - 0.5) * 0.32 * nf + (b.xy - 0.5) * 0.24; float ridge = 0.0;
        #ifdef COURSE
          float pass = vG.x / 3.6 + 20.0, seam = smoothstep(0.03, 0.0, abs(fract(pass) - 0.5) - 0.485) ; ridge = sin(vG.x * 112.0) * cf * (1.0 - uFresh * 0.7) * (1.0 - kEdge);
          if (vG.w > 0.01) { float cd = abs(abs(vG.x + uHalf + 0.98) - 0.115), aw = max(fwidth(vG.x), 0.004), gr = smoothstep(0.042 + aw, 0.034 - aw, cd) * vG.w; float side = sign(abs(vG.x + uHalf + 0.98) - 0.115) * sign(vG.x + uHalf + 0.98); ridge *= 1.0 - smoothstep(0.42, 0.34, abs(vG.x + uHalf + 0.98)) * vG.w; nAdd.x -= side * smoothstep(0.02, 0.04, cd) * gr * 0.9 * (1.0 - smoothstep(0.02, 0.06, aw)); diffuseColor.rgb *= 1.0 - gr * 0.20; }
          nAdd += ((b.xy - 0.5) * 1.5 + (a.xy - 0.5) * 1.3 * nf) * kEdge; diffuseColor.rgb *= mix(1.0, 0.94 + 0.16 * a.b, kEdge * nf);
          float skate = smoothstep(0.55, 0.72, texture2D(tSnow, vec2(vG.y * 0.06, vG.x * 0.16)).b) * smoothstep(uHalf, uHalf * 0.3, abs(vG.x)); ridge *= 1.0 - skate * 0.85; nAdd += (a.yx - 0.5) * skate * 0.5 * nf;
          nAdd.x += ridge * 0.24; diffuseColor.rgb *= 1.0 - seam * 0.045 - skate * 0.03 + ridge * 0.06 - 0.02 * step(0.5, fract(pass * 0.5)) + (b.b - 0.5) * 0.07;
          { vec3 sm = skateMarks(vG.xy, uHalf) * (1.0 - kEdge) * (1.0 - uFresh * 0.6); diffuseColor.rgb *= 1.0 - sm.x * 0.20 + sm.y * 0.05; nAdd.x += sm.z * 0.5 - sm.y * 0.12; }
        #else
          ridge = sin(vG.y * 170.0) * (1.0 - smoothstep(0.006, 0.02, fwidth(vG.y))); nAdd.y += ridge * 0.12; float step_ = sin(vG.y * 7.0 + (b.b - 0.5) * 5.0); nAdd.y += step_ * 0.03; diffuseColor.rgb *= 1.0 - 0.02 * step_ - 0.03 * smoothstep(0.4, 0.7, b.b);
          float on = 1.0 - kEdge; float tick = max(line(mod(vG.y + 5.0, 10.0), 5.0, 0.16) * step(uHalf - 2.4, abs(vG.x)), line(mod(vG.y + 2.5, 5.0), 2.5, 0.1) * step(uHalf - 1.1, abs(vG.x))) * step(uK * 0.55, vG.y) * step(vG.y, uHS + 12.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.14, 0.33), tick * on * 0.9);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.035, 0.05), line(vG.y, uK, 0.5) * on * 0.93); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.16, 0.5), max(line(vG.y, uHS, 0.5), line(vG.y, uHS + 1.0, 0.16)) * on * 0.93);
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz); wN = normalize(wN + vec3(nAdd.x, 0.0, -nAdd.y)); normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz); }`)
      .replace('#include <emissivemap_fragment>', `#ifdef HILL
        totalEmissiveRadiance += vec3(0.05, 0.85, 0.28) * line(vG.y, uBeat, 0.45) * (1.0 - kEdge) * 0.75;
      #endif`)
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
