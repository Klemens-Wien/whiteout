import * as THREE from 'three'
import { dotTexture } from './weather.ts'

export interface ParticleStyle {
  drag: number; gravity: number; growth: number
  life: [shortest: number, spread: number]
  opacity: number; fade: number
  /** How strongly the cloud lights up against the sun, and how many grains flash. */
  glow: number; glint: number
}
export const SNOW_DUST: ParticleStyle = { drag: 2.4, gravity: 4, growth: 1.6, life: [0.55, 0.5], opacity: 0.26, fade: 0.5, glow: 0.9, glint: 1 }
export const BREATH: ParticleStyle = { drag: 2.8, gravity: -0.22, growth: 2.1, life: [0.7, 0.5], opacity: 0.085, fade: 0.13, glow: 1.5, glint: 0 }

const VERTEX = /* glsl */ `
attribute vec3 aA; uniform float uPx, uT, uGlint; uniform vec3 uSun; varying float vA, vGlow, vGlint;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = max(-mv.z, 0.5);
  vA = aA.x * smoothstep(0.5, 2.0, -mv.z);
  float s = max(dot(normalize(position - cameraPosition), uSun), 0.0);
  vGlow = pow(s, 7.0); vGlint = uGlint * step(0.9, fract(aA.z * 17.0 + uT * (1.0 + aA.z))) * (0.25 + vGlow);
  gl_Position = projectionMatrix * vec4(mv.xyz * (1.0 - min(0.6, aA.y * 0.9 / d)), 1.0);
  gl_PointSize = clamp(uPx * aA.y / d, 0.0, 120.0);
}`
const FRAGMENT = /* glsl */ `
uniform sampler2D tD; uniform vec3 uCol, uSunCol; uniform float uGlow; varying float vA, vGlow, vGlint;
void main() {
  float a = texture2D(tD, gl_PointCoord).a * vA, core = smoothstep(0.14, 0.0, length(gl_PointCoord - 0.5)) * vGlint;
  if (a < 0.008) discard;
  gl_FragColor = vec4(uCol + uSunCol * (vGlow * uGlow + core * 2.5), min(1.0, a * (1.0 + vGlow) + core * 0.8));
}`

/** Ring buffer of soft points: snow dust from skis and falls, or exhaled vapour. */
export class Particles extends THREE.Points {
  private next = 0
  private capacity: number; private style: ParticleStyle
  private place: Float32Array; private speed: Float32Array; private life: Float32Array; private look: Float32Array
  u = {
    uPx: { value: 900 }, uT: { value: 0 }, tD: { value: null as THREE.Texture | null }, uCol: { value: new THREE.Color('#f2f6fa') },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(0, 0, 0) }, uGlow: { value: 0 }, uGlint: { value: 0 },
  }
  constructor(count: number, style: ParticleStyle) {
    const geometry = new THREE.BufferGeometry(); super(geometry)
    this.capacity = count; this.style = style
    this.place = new Float32Array(count * 3).fill(-999); this.speed = new Float32Array(count * 3); this.life = new Float32Array(count); this.look = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) this.look[i * 3 + 2] = Math.random()
    geometry.setAttribute('position', new THREE.BufferAttribute(this.place, 3).setUsage(THREE.DynamicDrawUsage))
    geometry.setAttribute('aA', new THREE.BufferAttribute(this.look, 3).setUsage(THREE.DynamicDrawUsage))
    this.frustumCulled = false; this.renderOrder = 19; this.u.tD.value = dotTexture(); this.u.uGlow.value = style.glow; this.u.uGlint.value = style.glint
    this.material = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: VERTEX, fragmentShader: FRAGMENT })
  }
  /** Adds three grains per unit of `count`. */
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, spread: number, count: number, size = 0.35) {
    const scatter = () => (Math.random() - 0.5) * spread, [shortest, more] = this.style.life
    for (let k = 0; k < count * 3; k++) {
      const i = this.next = (this.next + 1) % this.capacity
      this.place.set([x + scatter() * 0.12, y + Math.random() * 0.05, z + scatter() * 0.12], i * 3)
      this.speed.set([vx + scatter(), vy + Math.abs(scatter()) * 0.7, vz + scatter()], i * 3)
      this.life[i] = shortest + Math.random() * more; this.look[i * 3 + 1] = size * (0.22 + 0.95 * Math.random() ** 2)
    }
  }
  /** Light for the backlit look: direction towards the sun, its colour, and the colour of the snow. */
  setLight(sun: THREE.Vector3, sunColor: THREE.Color, body: THREE.Color) { this.u.uSun.value.copy(sun); this.u.uSunCol.value.copy(sunColor); this.u.uCol.value.copy(body) }
  update(dt: number, time: number, heightPx: number) {
    this.u.uT.value = time; this.u.uPx.value = heightPx
    const slow = Math.exp(-dt * this.style.drag)
    for (let i = 0; i < this.capacity; i++) if (this.life[i]! > 0) this.step(i, dt, slow)
    this.geometry.attributes.position!.needsUpdate = true; this.geometry.attributes.aA!.needsUpdate = true
  }
  private step(i: number, dt: number, slow: number) {
    const k = i * 3, left = Math.max(0, this.life[i]! - dt); this.life[i] = left
    for (let axis = 0; axis < 3; axis++) this.speed[k + axis]! *= slow
    this.speed[k + 1]! -= this.style.gravity * dt
    for (let axis = 0; axis < 3; axis++) this.place[k + axis]! += this.speed[k + axis]! * dt
    this.look[k] = Math.min(this.style.opacity, left * this.style.fade); this.look[k + 1]! *= 1 + dt * this.style.growth
    if (left === 0) { this.place[k + 1] = -999; this.look[k] = 0 }
  }
}
