import * as THREE from 'three'
import { clamp, damp } from '../../sim/math.ts'
import { ATM, GLSL_ATM } from './air.ts'
import type { VenueGeo } from './geo.ts'
import type { Ground } from './terrain.ts'
import { GLSL_WIND, air, gustAt, windAt } from './windField.ts'

const REACH = 42, NEAR_LIFE = 3.4
const VERTEX = /* glsl */ `
attribute vec4 aP, aS; attribute vec2 aY; varying vec4 vS; varying vec3 vAt, vRay; varying vec2 vU; ${GLSL_WIND}
void main() {
  vec2 dir = length(uAir.xy) > 0.01 ? normalize(uAir.xy) : uFront; float len = aS.x, high = aS.y; vec3 along = normalize(vec3(dir.x * len, aY.x, dir.y * len)), base = aP.xyz + along * len * position.x;
  vec3 view = normalize(base - cameraPosition), up = normalize(cross(along, view)); if (up.y < 0.0) up = -up; up = normalize(mix(up, vec3(0.0, 1.0, 0.0), aY.y));
  vec3 p = base + up * high * position.y * (aY.y > 0.5 ? 0.35 + 0.65 * position.x : 1.0); vU = vec2(position.x, position.y); vS = vec4(aP.w, aS.z, len, high); vAt = p; vRay = p - cameraPosition; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`
const FRAGMENT = /* glsl */ `
uniform sampler2D tN; uniform vec3 uCol, uSunCol; uniform float uTime; varying vec4 vS; varying vec3 vAt, vRay; varying vec2 vU; ${GLSL_ATM}
void main() {
  float wide = max(1.0, vS.z / 24.0), a1 = texture2D(tN, vec2(vU.x * vS.z / wide * 0.045 - uTime * 0.26 / wide + vS.x, vU.y * 0.22 + vS.x * 7.0)).b, a2 = texture2D(tN, vec2(vU.x * vS.z / wide * 0.13 - uTime * 0.55 / wide, vU.y * 0.5 + vS.x * 3.0)).b;
  float body = smoothstep(0.34, 0.86, a1 * 0.62 + a2 * 0.38 + (1.0 - vU.y) * 0.16 - 0.06), a = body * pow(1.0 - vU.y, 1.4) * smoothstep(0.0, 0.18, vU.x) * smoothstep(1.0, 0.45, vU.x) * vS.y * smoothstep(1.0, 4.0, length(vRay)); if (a < 0.006) discard;
  float d = length(vRay); vec3 ray = vRay / d, col = uCol + uSunCol * pow(max(dot(ray, uAtm[2].xyz), 0.0), 6.0) * 0.8; col = mix(col, airColor(ray), airAmount(cameraPosition, ray, d));
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/** Snow that the wind carries: low veils creeping over the ground around the camera, and banners on exposed ridges. */
export class DriftSnow extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  private place: Float32Array; private size: Float32Array; private rise: Float32Array; private life: Float32Array
  private near: number; private ground: Ground; private ridges: THREE.Vector4[]; private wind = new THREE.Vector3(); private strength = 0
  constructor(near: number, { geo, ground, noise }: { geo: VenueGeo; ground: Ground; noise: THREE.Texture }) {
    const ridges = ridgePoints(geo, near ? 26 : 12), n = near + ridges.length, g = new THREE.InstancedBufferGeometry(), strip: number[] = [], index: number[] = []
    for (let i = 0; i <= 6; i++) strip.push(i / 6, 0, 0, i / 6, 1, 0); for (let i = 0; i < 6; i++) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3)
    g.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3)); g.setIndex(index)
    super(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...air, uAtm: { value: ATM }, tN: { value: noise }, uCol: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uTime: { value: 0 } } }))
    this.near = near; this.ground = ground; this.ridges = ridges; this.place = new Float32Array(n * 4); this.size = new Float32Array(n * 4); this.rise = new Float32Array(n * 2); this.life = new Float32Array(n)
    for (let i = 0; i < near; i++) this.life[i] = Math.random() * NEAR_LIFE
    ridges.forEach((p, k) => { const i = near + k; this.place.set([p.x, p.y, p.z, Math.random()], i * 4); this.size.set([p.w * 0.10, p.w * 0.020, 0, 0], i * 4); this.rise.set([p.w * 0.004, 1], i * 2) })
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(this.place, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(this.size, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aY', new THREE.InstancedBufferAttribute(this.rise, 2).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = n
    this.frustumCulled = false; this.renderOrder = 16; this.visible = false
  }
  setLight(body: THREE.Color, sun: THREE.Color) { this.material.uniforms.uCol!.value.copy(body); this.material.uniforms.uSunCol!.value.copy(sun) }
  update(dt: number, time: number, cam: THREE.Vector3) {
    const creep = air.uCreep.value.x, { x, y, z: gust } = air.uAir.value, high = clamp((Math.hypot(x, y) + gust * 0.8 - 1.5) / 3, 0, 1); this.strength = damp(this.strength, creep, 1.5, dt)
    this.visible = this.strength > 0.02 || high > 0.02; if (!this.visible) return
    this.material.uniforms.uTime!.value = time
    for (let i = 0; i < this.near; i++) this.creepOn(i, dt, cam)
    this.ridges.forEach((p, k) => { this.size[(this.near + k) * 4 + 2] = high * 0.95 * clamp(gustAt(p.x * 0.05, p.z * 0.05) * 1.5 - 0.15, 0.1, 1) })
    for (const name of ['aP', 'aS', 'aY']) this.geometry.getAttribute(name)!.needsUpdate = true
  }
  private creepOn(i: number, dt: number, cam: THREE.Vector3) {
    const { place, size, rise, life } = this, k = i * 4; life[i]! -= dt
    if (life[i]! <= 0 || Math.abs(place[k]! - cam.x) > REACH || Math.abs(place[k + 2]! - cam.z) > REACH) {
      const turn = Math.random() * 6.283, far = 3 + (REACH - 6) * Math.sqrt(Math.random()); life[i] = NEAR_LIFE * (0.6 + 0.4 * Math.random())
      place[k] = cam.x + Math.sin(turn) * far; place[k + 2] = cam.z + Math.cos(turn) * far; place[k + 3] = Math.random(); size[k] = 5 + 9 * Math.random(); size[k + 1] = 0.16 + 0.42 * Math.random() ** 2
    }
    const w = windAt(place[k]!, place[k + 2]!, this.wind), speed = Math.hypot(w.x, w.z) || 1, len = size[k]!; place[k]! += w.x * dt * 0.75; place[k + 2]! += w.z * dt * 0.75
    const y0 = this.ground(place[k]!, place[k + 2]!), y1 = this.ground(place[k]! + (w.x / speed) * len, place[k + 2]! + (w.z / speed) * len), age = life[i]! / NEAR_LIFE; place[k + 1] = y0 + 0.02; rise[i * 2] = y1 - y0
    size[k + 2] = this.strength * 0.5 * clamp(speed / 4, 0, 1) * Math.min(1, age * 4, (1 - age) * 5 + 0.1)
  }
  dispose() { this.geometry.dispose(); this.material.dispose() }
}

/** Bare summits and crests on the skyline above the forest: x, y, z and the distance from the venue. */
function ridgePoints(geo: VenueGeo, most: number): THREE.Vector4[] {
  const found: (THREE.Vector4 & { rank?: number })[] = [], { bounds: b } = geo, cx = geo.bearing === null ? 0 : (b.x1 + b.x2) / 2, cz = geo.bearing === null ? 0 : (b.z1 + b.z2) / 2, home = geo.height(cx, cz)
  for (let i = 0; i < 144; i++) {
    const turn = (i / 144) * Math.PI * 2, sx = Math.sin(turn), sz = Math.cos(turn); let best = 0.045, top: THREE.Vector4 | null = null
    for (let far = 1100; far < 9400; far *= 1.035) { const x = cx + sx * far, z = cz + sz * far, h = geo.height(x, z), rise = (h - home) / far; if (rise > best) { best = rise; top = new THREE.Vector4(x, h, z, far) } }
    if (top && geo.trees(top.x, top.z, top.y) < 0.12) found.push(Object.assign(top, { rank: best }))
  }
  return found.sort((p, q) => q.rank! - p.rank!).slice(0, most)
}
