import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const softDot = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) }
let dot: THREE.Texture | null = null
export const dotTexture = () => (dot ??= softDot())

/** Falling snow: a box of flakes that wraps around the camera, so density stays constant wherever the camera flies. */
export class Snowfall extends THREE.Points {
  u = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3(0.6, -1.5, 0.4) }, uAlpha: { value: 0 }, uPx: { value: 900 }, uCol: { value: new THREE.Color('#eef3f8') }, tD: { value: null as THREE.Texture | null }, uVel: { value: new THREE.Vector3() }, uShift: { value: new THREE.Vector3() } }
  constructor(n: number) {
    const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), s = new Float32Array(n)
    for (let i = 0; i < n; i++) { a[i * 3] = Math.random(); a[i * 3 + 1] = Math.random(); a[i * 3 + 2] = Math.random(); s[i] = 0.5 + Math.random() ** 2 }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1))
    super(g); this.u.tD.value = dotTexture(); this.frustumCulled = false; this.renderOrder = 20
    this.material = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `uniform float uT, uPx; uniform vec3 uCam, uWind, uShift, uVel; attribute float aS; varying float vA; varying vec3 vRun;
        void main() { vec3 B = vec3(24.0, 14.0, 24.0); vec3 p = position * B + uShift * (0.75 + 0.5 * aS); p.x += sin(uT * 1.3 + position.y * 40.0) * 0.5; p.z += cos(uT * 1.1 + position.x * 40.0) * 0.5;
          p = mod(p - uCam, B) - B * 0.5; vec4 mv = viewMatrix * vec4(uCam + p, 1.0); float d = -mv.z; vA = smoothstep(0.6, 2.5, d) * smoothstep(12.0, 7.5, length(p)); gl_Position = projectionMatrix * mv; float px = uPx * 0.03 * aS / max(d, 0.4); vA *= min(1.0, px / 1.6) * smoothstep(34.0, 9.0, px); px = clamp(px, 1.6, 34.0);
          vec4 back = projectionMatrix * (mv - vec4(mat3(viewMatrix) * (uWind * (0.75 + 0.5 * aS) - uVel) * 0.013, 0.0)); vec2 run = (gl_Position.xy / gl_Position.w - back.xy / max(back.w, 0.1)) * uPx * 0.5 * vec2(projectionMatrix[0][0] / projectionMatrix[1][1] > 0.0 ? projectionMatrix[1][1] / projectionMatrix[0][0] : 1.0, 1.0);
          float len = min(length(run), 5.0 * px + 6.0); vRun = vec3(len > 0.4 ? normalize(run) : vec2(1.0, 0.0), 1.0 + len / px); vA /= 0.55 + 0.45 * vRun.z; gl_PointSize = px + len; }`,
      fragmentShader: 'uniform sampler2D tD; uniform float uAlpha; uniform vec3 uCol; varying float vA; varying vec3 vRun; void main() { vec2 q = gl_PointCoord - 0.5; q.y = -q.y; q = vec2(dot(q, vRun.xy), dot(q, vec2(-vRun.y, vRun.x)) * vRun.z); if (abs(q.y) > 0.5) discard; float a = texture2D(tD, q + 0.5).a * vA * uAlpha; if (a < 0.01) discard; gl_FragColor = vec4(uCol, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    })
  }
  /** Flakes fly with the air; the way is added up so that a change of the wind never makes them jump. */
  update(dt: number, time: number, view: { at: THREE.Vector3; heightPx: number }, wind: THREE.Vector3) {
    const { uT, uCam, uPx, uWind, uShift, uVel } = this.u; uT.value = time; uPx.value = view.heightPx; uWind.value.set(wind.x * ALOFT, FALL, wind.z * ALOFT); uShift.value.addScaledVector(uWind.value, dt)
    if (dt > 0) uVel.value.lerp(MOVED.subVectors(view.at, uCam.value).divideScalar(dt).clampLength(0, 26), 0.35); uCam.value.copy(view.at)
  }
}
/** Flakes fall slowly and come from higher up, where the wind is stronger than at the ground. */
const FALL = -1.35, ALOFT = 1.6, MOVED = new THREE.Vector3()

/** Distant snowfall: two open drums around the camera with drifting flakes, for the depth that single flakes cannot give. */
export class SnowVeil extends THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  u = { uT: { value: 0 }, uAlpha: { value: 0 }, uCol: { value: new THREE.Color('#eef3f8') }, uDrift: { value: 0 }, uLean: { value: 0 }, tF: { value: null as THREE.Texture | null } }
  constructor() {
    const drums = [[14, 6], [34, 11]].map(([r, n], i) => { const g = new THREE.CylinderGeometry(r, r, r! * 2.4, 40, 1, true), uv = g.attributes.uv!; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * n!, uv.getY(k) * 2.7); g.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(uv.count).fill(i), 1)); return g })
    super(mergeGeometries(drums)!, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide,
      vertexShader: 'attribute float aL; varying vec2 vU; varying float vH, vL; void main() { vU = uv; vL = aL; vH = position.y / (aL > 0.5 ? 40.8 : 16.8); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D tF; uniform float uT, uAlpha, uDrift, uLean; uniform vec3 uCol; varying vec2 vU; varying float vH, vL; void main() { float v = vL > 0.5 ? 0.045 : 0.09; vec2 q = vU + vec2(uDrift * v * 0.6 + vU.y * uLean, uT * v); float a = (texture2D(tF, q).a + 0.7 * texture2D(tF, q * 1.37 + vec2(0.31 + uT * v * 0.2, uT * v * 0.35)).a) * uAlpha * smoothstep(1.0, 0.45, abs(vH)); if (a < 0.01) discard; gl_FragColor = vec4(uCol, min(0.9, a));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }))
    this.material.uniforms = this.u; this.u.tF.value = flakeSheet(); this.frustumCulled = false; this.renderOrder = 17
  }
  /** across = wind from left to right of the picture in m/s. */
  update(dt: number, time: number, at: THREE.Vector3, across: number) { this.u.uT.value = time; this.u.uDrift.value -= across * dt; this.u.uLean.value += (THREE.MathUtils.clamp(across * 0.12, -0.9, 0.9) - this.u.uLean.value) * Math.min(1, dt * 2); this.position.copy(at) }
  dispose() { this.geometry.dispose(); this.material.dispose(); this.u.tF.value?.dispose() }
}
function flakeSheet(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!
  for (let i = 0; i < 520; i++) { const x = Math.random() * 512, y = Math.random() * 512, r = 1.1 + Math.random() ** 3 * 3; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { if (x + dx < -9 || x + dx > 521 || y + dy < -9 || y + dy > 521) continue; const l = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r * 1.7); l.addColorStop(0, 'rgba(255,255,255,.95)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(x + dx - 9, y + dy - 9, 18, 18) } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t
}

/** Halos around the floodlights. */
export function glowPoints(ps: [number, number, number][], size: number, color: string): THREE.Points {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps.flat(), 3))
  const m = new THREE.PointsMaterial({ map: dotTexture(), size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color, opacity: 0.55, fog: false, sizeAttenuation: true }), o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 18; return o
}
