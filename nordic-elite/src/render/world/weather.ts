import * as THREE from 'three'

const softDot = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) }
let dot: THREE.Texture | null = null
export const dotTexture = () => (dot ??= softDot())

/** Falling snow: a box of flakes that wraps around the camera, so density stays constant wherever the camera flies. */
export class Snowfall extends THREE.Points {
  u = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3(0.6, -1.5, 0.4) }, uAlpha: { value: 0 }, uPx: { value: 900 }, uCol: { value: new THREE.Color('#eef3f8') }, tD: { value: null as THREE.Texture | null }, uVel: { value: new THREE.Vector3() } }
  constructor(n: number) {
    const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), s = new Float32Array(n)
    for (let i = 0; i < n; i++) { a[i * 3] = Math.random(); a[i * 3 + 1] = Math.random(); a[i * 3 + 2] = Math.random(); s[i] = 0.5 + Math.random() ** 2 }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1))
    super(g); this.u.tD.value = dotTexture(); this.frustumCulled = false; this.renderOrder = 20
    this.material = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `uniform float uT, uPx; uniform vec3 uCam, uWind; attribute float aS; varying float vA;
        void main() { vec3 B = vec3(46.0, 26.0, 46.0); vec3 p = position * B + uWind * uT * (0.75 + 0.5 * aS); p.x += sin(uT * 1.3 + position.y * 40.0) * 0.5; p.z += cos(uT * 1.1 + position.x * 40.0) * 0.5;
          p = mod(p - uCam, B) - B * 0.5; vec4 mv = viewMatrix * vec4(uCam + p, 1.0); float d = -mv.z; vA = smoothstep(0.6, 2.5, d) * smoothstep(23.0, 12.0, length(p)); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uPx * 0.024 * aS / max(d, 0.4), 1.2, 26.0); }`,
      fragmentShader: 'uniform sampler2D tD; uniform float uAlpha; uniform vec3 uCol; varying float vA; void main() { float a = texture2D(tD, gl_PointCoord).a * vA * uAlpha; if (a < 0.01) discard; gl_FragColor = vec4(uCol, a); }',
    })
  }
}

/** Snow dust from skis, landings and falls. */
export class Spray extends THREE.Points {
  private n: number; private p: Float32Array; private v: Float32Array; private life: Float32Array; private a: Float32Array; private i = 0
  u = { uPx: { value: 900 }, tD: { value: null as THREE.Texture | null }, uCol: { value: new THREE.Color('#f2f6fa') } }
  constructor(n: number) {
    const g = new THREE.BufferGeometry(); super(g); this.n = n; this.p = new Float32Array(n * 3).fill(-999); this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.a = new Float32Array(n * 2)
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aA', new THREE.BufferAttribute(this.a, 2).setUsage(THREE.DynamicDrawUsage)); this.frustumCulled = false; this.renderOrder = 19; this.u.tD.value = dotTexture()
    this.material = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: 'attribute vec2 aA; uniform float uPx; varying float vA; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vA = aA.x * smoothstep(0.5, 2.0, -mv.z); gl_Position = projectionMatrix * vec4(mv.xyz * (1.0 - min(0.6, aA.y * 0.9 / max(-mv.z, 0.5))), 1.0); gl_PointSize = clamp(uPx * aA.y / max(-mv.z, 0.5), 0.0, 120.0); }', fragmentShader: 'uniform sampler2D tD; uniform vec3 uCol; varying float vA; void main() { float a = texture2D(tD, gl_PointCoord).a * vA; if (a < 0.008) discard; gl_FragColor = vec4(uCol, a); }' })
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, spread: number, count: number, size = 0.35) {
    for (let k = 0; k < count * 3; k++) { const i = this.i = (this.i + 1) % this.n, r = () => (Math.random() - 0.5) * spread; this.p.set([x + r() * 0.12, y + Math.random() * 0.05, z + r() * 0.12], i * 3); this.v.set([vx + r(), vy + Math.abs(r()) * 0.7, vz + r()], i * 3); this.life[i] = 0.55 + Math.random() * 0.5; this.a[i * 2 + 1] = size * (0.22 + 0.95 * Math.random() ** 2) }
  }
  update(dt: number) {
    for (let i = 0; i < this.n; i++) { if (this.life[i]! <= 0) continue; this.life[i]! -= dt; const l = Math.max(0, this.life[i]!), d = Math.exp(-dt * 2.4), k = i * 3; this.v[k]! *= d; this.v[k + 1] = this.v[k + 1]! * d - 4 * dt; this.v[k + 2]! *= d; this.p[k]! += this.v[k]! * dt; this.p[k + 1]! += this.v[k + 1]! * dt; this.p[k + 2]! += this.v[k + 2]! * dt; this.a[i * 2] = Math.min(0.26, l * 0.5); this.a[i * 2 + 1]! *= 1 + dt * 1.6; if (l === 0) { this.p[k + 1] = -999; this.a[i * 2] = 0 } }
    this.geometry.attributes.position!.needsUpdate = true; this.geometry.attributes.aA!.needsUpdate = true
  }
}

/** Halos around the floodlights. */
export function glowPoints(ps: [number, number, number][], size: number, color: string): THREE.Points {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps.flat(), 3))
  const m = new THREE.PointsMaterial({ map: dotTexture(), size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color, opacity: 0.55, fog: false, sizeAttenuation: true }), o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 18; return o
}
