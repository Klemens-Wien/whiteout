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

/** Halos around the floodlights. */
export function glowPoints(ps: [number, number, number][], size: number, color: string): THREE.Points {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ps.flat(), 3))
  const m = new THREE.PointsMaterial({ map: dotTexture(), size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color, opacity: 0.55, fog: false, sizeAttenuation: true }), o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 18; return o
}
