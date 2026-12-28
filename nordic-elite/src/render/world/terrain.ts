import * as THREE from 'three'
import type { VenueGeo } from './geo.ts'
import { fbm2 } from './geo.ts'
import type { WorldTex } from './textures.ts'
import { clamp01, smoothstep } from '../../sim/math.ts'

/** Axis positions, dense near the venue, growing cells outside. */
function axis(lo: number, hi: number, dense: [number, number], fine: number, grow: number) {
  const out: number[] = []; let x = dense[0], c = fine
  const left: number[] = []; while (x > lo) { left.push(x); c *= grow; x -= c } left.push(lo); out.push(...left.reverse())
  x = dense[0] + fine; while (x < dense[1]) { out.push(x); x += fine } c = fine
  while (x < hi) { out.push(x); c *= grow; x += c } out.push(hi); return out
}
export const treeDensity = (x: number, z: number, h: number, look: VenueGeo['venue']['look']) => {
  const n = fbm2(x / 130 + 40, z / 130 - 12, 3) * 0.5 + 0.5, t = 1 - smoothstep(look.treeline * 0.72, look.treeline * 1.12, h + n * 90 - 45)
  return clamp01((n - 0.62 + look.forest * 0.62) * 4) * t
}

export function buildTerrain(geo: VenueGeo, tex: WorldTex, fine: number, material?: THREE.Material): { near: THREE.Mesh; far: THREE.Mesh; mat: THREE.Material } {
  const { look } = geo.venue, mat = material ?? terrainMaterial(tex, look.rock)
  const mk = (pos: Float32Array, idx: Uint32Array, surf: Float32Array) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('surf', new THREE.BufferAttribute(surf, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); return g
  }
  const xs = axis(-1000, 1000, [-330, 560], fine, 1.07), zs = axis(-1000, 1000, [-430, 440], fine, 1.07), nx = xs.length, nz = zs.length
  const pos = new Float32Array(nx * nz * 3), surf = new Float32Array(nx * nz * 3), idx = new Uint32Array((nx - 1) * (nz - 1) * 6)
  let k = 0
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i]!, z = zs[j]!, h = geo.height(x, z), n = j * nx + i
    pos[n * 3] = x; pos[n * 3 + 1] = h; pos[n * 3 + 2] = z
    const cl = geo.clear(x, z); surf[n * 3] = treeDensity(x, z, h, look) * smoothstep(3, 14, cl); surf[n * 3 + 1] = 1 - smoothstep(0, 9, cl); surf[n * 3 + 2] = 1 - smoothstep(8, 95, cl)
    if (i < nx - 1 && j < nz - 1) { const a = n, b = n + 1, c = n + nx, d = c + 1; idx.set((i + j) & 1 ? [a, c, b, b, c, d] : [a, c, d, a, d, b], k); k += 6 }
  }
  const near = new THREE.Mesh(mk(pos, idx, surf), mat); near.receiveShadow = true
  // far relief: polar grid with growing rings
  const seg = 288, R: number[] = []; let r = 880, step = 26; while (r < 7000) { R.push(r); step *= 1.035; r += step } R.push(7000)
  const fp = new Float32Array(R.length * (seg + 1) * 3), fs = new Float32Array(R.length * (seg + 1) * 3), fi = new Uint32Array((R.length - 1) * seg * 6); k = 0
  R.forEach((rr, j) => { for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, x = Math.sin(a) * rr, z = Math.cos(a) * rr, h = geo.height(x, z), n = j * (seg + 1) + i
    fp[n * 3] = x; fp[n * 3 + 1] = h - (1 - smoothstep(900, 1050, rr)) * 14; fp[n * 3 + 2] = z; fs[n * 3] = treeDensity(x, z, h, look)
    if (j < R.length - 1 && i < seg) { fi.set([n, n + seg + 1, n + 1, n + 1, n + seg + 1, n + seg + 2], k); k += 6 }
  } })
  const far = new THREE.Mesh(mk(fp, fi, fs), mat); far.receiveShadow = false
  return { near, far, mat }
}

/** Snow with drift relief and glints, rock on steep faces, distant forest as texture. */
export function terrainMaterial(tex: WorldTex, rock: string): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: '#f0f3f7', roughness: 0.88 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tSnow: { value: tex.snow }, tRock: { value: tex.rock }, uRock: { value: new THREE.Color(rock) } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 surf; varying vec3 vSurf; varying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf; vWp = position; vWn = normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSurf; varying vec3 vWp; varying vec3 vWn; uniform sampler2D tSnow, tRock; uniform vec3 uRock; vec2 nAdd; float kRock, kWood;
      float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dist = length(vWp - cameraPosition), nf = 1.0 - smoothstep(18.0, 90.0, dist), mf = 1.0 - smoothstep(160.0, 700.0, dist); vec3 wn = normalize(vWn);
        vec3 a = texture2D(tSnow, vWp.xz * 0.37).rgb, b = texture2D(tSnow, vWp.xz * 0.043 + 0.3).rgb, c = texture2D(tRock, vWp.xz * 0.0031).rgb;
        nAdd = (a.xy - 0.5) * 0.7 * nf + (b.xy - 0.5) * 0.85 * mf * (1.0 - vSurf.y * 0.8);
        vec2 tuv = abs(wn.x) > abs(wn.z) ? vWp.zy : vWp.xy; vec2 tuv2 = mat2(0.8, 0.6, -0.6, 0.8) * tuv; vec3 rk = texture2D(tRock, tuv * 0.021).rgb, rk2 = texture2D(tRock, tuv2 * vec2(0.0037, 0.0053)).rgb, rk3 = texture2D(tRock, tuv2 * 0.00107 + 0.4).rgb;
        float far_ = smoothstep(500.0, 1800.0, dist), rb = mix(rk.b, rk2.b, far_), steep = 1.0 - wn.y; kRock = smoothstep(0.30, 0.44, steep + (rk2.b - 0.5) * 0.30 + (rk3.b - 0.5) * 0.26 + (rk.b - 0.5) * 0.10 * (1.0 - far_));
        vec3 rc = uRock * (0.32 + 0.9 * rb) * (0.65 + 0.7 * rk3.b); rc = mix(rc, vec3(0.86, 0.9, 0.95), smoothstep(0.60, 0.8, rb + (1.0 - steep) * 0.55 - 0.30) * 0.8);
        nAdd = mix(nAdd, (rk.xy - 0.5) * 1.7 * mf + (rk2.xy - 0.5) * 1.5 + (rk3.xy - 0.5) * 1.1, kRock);
        diffuseColor.rgb *= 1.0 - (0.5 - a.b) * 0.12 * nf - vSurf.x * 0.10;
        diffuseColor.rgb = mix(diffuseColor.rgb, rc, kRock);
        vec2 tc_ = vWp.xz / 7.5 + (vec2(texture2D(tSnow, vWp.xz * 0.0097).b, texture2D(tSnow, vWp.zx * 0.0083 + 0.4).b) - 0.5) * 5.0; tc_.x += hash3(vec3(floor(tc_.y), 1.0, 5.0)); vec2 ti = floor(tc_), tf = fract(tc_) - 0.5; float fwT = max(fwidth(tc_.x), fwidth(tc_.y)), tr = hash3(vec3(ti, 3.0)), tr2 = hash3(vec3(ti, 9.0)); vec2 off_ = (vec2(tr, tr2) - 0.5) * 0.5; float crown = smoothstep(0.62, 0.05, length(tf - off_)) * (0.45 + 0.55 * tr2), tk = 1.0 - smoothstep(0.35, 1.4, fwT); float wt = mix(0.36 + 0.12 * (texture2D(tSnow, vWp.xz * 0.0043).b - 0.5) * 4.0, crown, tk);
        float wt2 = texture2D(tSnow, vWp.xz * 0.0041).b * 0.6 + texture2D(tRock, vWp.zx * 0.0117 + 0.2).b * 0.4; kWood = smoothstep(520.0, 980.0, dist) * (1.0 - kRock * 0.7) * smoothstep(0.34, 0.60, vSurf.x * 0.62 + (wt2 - 0.5) * 0.9 + 0.05) * step(0.02, vSurf.x);
        vec3 wood = mix(vec3(0.018, 0.032, 0.03), vec3(0.15, 0.20, 0.215), wt); diffuseColor.rgb = mix(diffuseColor.rgb, wood, kWood * 0.94); nAdd += (tf - off_) * tk * kWood * 1.6;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 wN = normalize(vWn); wN = normalize(wN + vec3(nAdd.x, 0.0, -nAdd.y)); normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.86, 0.95, kRock + kWood);')
      .replace('#include <opaque_fragment>', `
        if (kRock < 0.5 && dist < 26.0) { vec3 q = vWp * 95.0, ip = floor(q); float r = hash3(ip); vec3 hv = normalize(normalize(cameraPosition - vWp) + vec3(uAtm[2].xyz)); float g = pow(max(0.0, dot(normalize(vec3(hash3(ip + 3.1) - 0.5, 0.55, hash3(ip + 7.7) - 0.5)), hv)), 90.0);
          outgoingLight += directLightGlint() * g * step(0.9, r) * (1.0 - smoothstep(4.0, 22.0, dist)) * smoothstep(0.42, 0.1, length(fract(q) - 0.5)) * 0.7; }
        outgoingLight *= mix(1.0, mix(0.07, 1.0, vSurf.z), uAtm[3].z);
        #include <opaque_fragment>`)
      .replace('void main() {', `vec3 directLightGlint() {
        #if NUM_DIR_LIGHTS > 0
          return directionalLights[0].color * 1.6;
        #else
          return vec3(0.0);
        #endif
      }
      void main() {`)
  }
  return m
}
