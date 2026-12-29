import * as THREE from 'three'

export interface ParticleStyle {
  /** Share of single crystals; the rest are small clouds of powder. */
  grains: number
  drag: number; gravity: number; growth: number
  life: [shortest: number, spread: number]
  opacity: number
  /** How strongly the cloud lights up against the sun, and how many grains flash. */
  glow: number; glint: number
}
export const SNOW_DUST: ParticleStyle = { grains: 0.74, drag: 2.6, gravity: 0.9, growth: 1.9, life: [0.45, 0.75], opacity: 0.34, glow: 0.9, glint: 1 }
/** Snow that slides from the branches and hangs in the air as a long veil. */
export const POWDER: ParticleStyle = { grains: 0.3, drag: 1.5, gravity: 1.7, growth: 0.75, life: [1.5, 1.9], opacity: 0.26, glow: 1.1, glint: 1 }
export const BREATH: ParticleStyle = { grains: -1, drag: 2.8, gravity: -0.22, growth: 2.1, life: [0.7, 0.5], opacity: 0.075, glow: 0.45, glint: 0 }

const CELL = 96
/** Four torn little clouds in a 2 x 2 sheet. */
function puffSheet(): THREE.Texture {
  const c = document.createElement('canvas'), n = CELL * 2; c.width = c.height = n; const g = c.getContext('2d')!, img = g.createImageData(n, n)
  const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }, ease = (t: number) => t * t * (3 - 2 * t)
  const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j), top = hash(i, j) * (1 - u) + hash(i + 1, j) * u, low = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u; return top * (1 - v) + low * v }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const px = ((x % CELL) + 0.5) / CELL - 0.5, py = ((y % CELL) + 0.5) / CELL - 0.5, seed = Math.floor(x / CELL) * 17 + Math.floor(y / CELL) * 31, f = noise(px * 5 + seed, py * 5 + 9) * 0.55 + noise(px * 11 + seed, py * 11) * 0.3 + noise(px * 26, py * 26 + seed) * 0.15
    const body = Math.max(0, 1 - Math.hypot(px, py) * 2.15); img.data.set([255, 255, 255, 255 * Math.min(1, Math.max(0, body * 1.5 * (f * 1.9 - 0.35)))], (y * n + x) * 4)
  }
  g.putImageData(img, 0, 0); return new THREE.CanvasTexture(c)
}
let puffs: THREE.Texture | null = null

const VERTEX = /* glsl */ `
attribute vec4 aA; uniform float uPx, uT, uGlint, uGrains; uniform vec3 uSun; varying float vA, vGlow, vGlint, vAge; varying vec3 vSpin; varying vec2 vCell;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = max(-mv.z, 0.5), grain = step(aA.z, uGrains);
  vA = aA.x * smoothstep(0.4, 1.6, -mv.z); vAge = aA.w;
  float s = max(dot(normalize(position - cameraPosition), uSun), 0.0), turn = aA.z * 97.0 + (fract(aA.z * 31.0) - 0.5) * vAge * 2.0;
  vGlow = pow(s, 7.0); vGlint = grain * uGlint * step(0.86, fract(aA.z * 17.0 + uT * (1.0 + aA.z))) * (0.25 + vGlow);
  vSpin = vec3(cos(turn), sin(turn), grain); vCell = floor(vec2(fract(aA.z * 7.0), fract(aA.z * 13.0)) * 2.0) * 0.5;
  gl_Position = projectionMatrix * vec4(mv.xyz * (1.0 - min(0.6, aA.y * 0.9 / d)), 1.0);
  float px = uPx * aA.y / d; vA *= grain > 0.5 ? min(1.0, px / 1.5) : 1.0; gl_PointSize = clamp(px, 1.5, 190.0);
}`
const FRAGMENT = /* glsl */ `
uniform sampler2D tD; uniform vec3 uCol, uSunCol; uniform float uGlow; varying float vA, vGlow, vGlint, vAge; varying vec3 vSpin; varying vec2 vCell;
void main() {
  vec2 p = gl_PointCoord - 0.5; float a;
  if (vSpin.z > 0.5) a = smoothstep(0.5, 0.12, length(p));
  else { vec2 q = clamp(mat2(vSpin.x, vSpin.y, -vSpin.y, vSpin.x) * p, -0.49, 0.49) + 0.5; a = smoothstep(vAge * 0.55, 0.5 + vAge * 0.5, texture2D(tD, vCell + q * 0.5).a); }
  a *= vA; if (a < 0.006) discard;
  gl_FragColor = vec4(uCol + uSunCol * (vGlow * uGlow + vGlint * 2.5), min(1.0, a * (1.0 + vGlow)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/** Ring buffer of soft points: snow dust from skis and falls, or exhaled vapour. */
export class Particles extends THREE.Points {
  private next = 0
  private capacity: number; private style: ParticleStyle
  private place: Float32Array; private speed: Float32Array; private life: Float32Array; private span: Float32Array; private look: Float32Array
  u = {
    uPx: { value: 900 }, uT: { value: 0 }, tD: { value: null as THREE.Texture | null }, uCol: { value: new THREE.Color('#f2f6fa') },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(0, 0, 0) }, uGlow: { value: 0 }, uGlint: { value: 0 }, uGrains: { value: 0 },
  }
  constructor(count: number, style: ParticleStyle) {
    const geometry = new THREE.BufferGeometry(); super(geometry)
    this.capacity = count; this.style = style
    this.place = new Float32Array(count * 3).fill(-999); this.speed = new Float32Array(count * 3); this.life = new Float32Array(count); this.span = new Float32Array(count).fill(1); this.look = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) this.look[i * 4 + 2] = Math.random()
    geometry.setAttribute('position', new THREE.BufferAttribute(this.place, 3).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('aA', new THREE.BufferAttribute(this.look, 4).setUsage(THREE.DynamicDrawUsage))
    this.frustumCulled = false; this.renderOrder = 19; this.u.tD.value = puffs ??= puffSheet(); this.u.uGrains.value = style.grains; this.u.uGlow.value = style.glow; this.u.uGlint.value = style.glint
    this.material = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: VERTEX, fragmentShader: FRAGMENT })
  }
  /** Adds three particles per unit of `count`. */
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, spread: number, count: number, size = 0.35) {
    const scatter = () => (Math.random() - 0.5) * spread, [shortest, more] = this.style.life
    for (let k = 0; k < count * 3; k++) {
      const i = this.next = (this.next + 1) % this.capacity
      this.place.set([x + scatter() * 0.12, y + Math.random() * 0.05, z + scatter() * 0.12], i * 3)
      this.speed.set([vx + scatter(), vy + Math.abs(scatter()) * 0.7, vz + scatter()], i * 3)
      this.life[i] = this.span[i] = shortest + Math.random() * more; this.look[i * 4 + 1] = this.grain(i) ? 0.012 + 0.034 * Math.random() ** 2 : size * (0.5 + 1.1 * Math.random() ** 2)
    }
  }
  /** Light for the backlit look: direction towards the sun, its colour, and the colour of the snow. */
  setLight(sun: THREE.Vector3, sunColor: THREE.Color, body: THREE.Color) { this.u.uSun.value.copy(sun); this.u.uSunCol.value.copy(sunColor); this.u.uCol.value.copy(body) }
  /** wind in m/s: loose snow and breath are carried along by it. */
  update(dt: number, time: number, heightPx: number, wind: THREE.Vector3) {
    this.u.uT.value = time; this.u.uPx.value = heightPx
    const slow = Math.exp(-dt * this.style.drag)
    for (let i = 0; i < this.capacity; i++) if (this.life[i]! > 0) this.step(i, dt, slow, wind)
    this.geometry.attributes.position!.needsUpdate = true; this.geometry.attributes.aA!.needsUpdate = true
  }
  private grain(i: number) { return this.look[i * 4 + 2]! <= this.style.grains }
  private step(i: number, dt: number, slow: number, wind: THREE.Vector3) {
    const k = i * 3, n = i * 4, left = Math.max(0, this.life[i]! - dt), age = 1 - left / this.span[i]!, grain = this.grain(i); this.life[i] = left
    this.speed[k] = wind.x + (this.speed[k]! - wind.x) * slow; this.speed[k + 1]! *= slow; this.speed[k + 2] = wind.z + (this.speed[k + 2]! - wind.z) * slow
    this.speed[k + 1]! -= (grain ? 7 : this.style.gravity) * dt
    for (let axis = 0; axis < 3; axis++) this.place[k + axis]! += this.speed[k + axis]! * dt
    this.look[n] = grain ? 0.95 * Math.min(1, 3 * (1 - age)) : this.style.opacity * Math.min(1, age * 14) * (1 - age); if (!grain) this.look[n + 1]! *= 1 + dt * this.style.growth; this.look[n + 3] = age
    if (left === 0) { this.place[k + 1] = -999; this.look[n] = 0 }
  }
}
