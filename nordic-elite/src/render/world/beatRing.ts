import * as THREE from 'three'

const RADIUS = 1.05, OUTER = 2.15, SIZE = 5
const VERTEX = /* glsl */ `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const FRAGMENT = /* glsl */ `
uniform float uBeat, uFlash, uAlpha; uniform vec3 uTone; varying vec2 vP;
float line(float r, float at, float width) { float w = fwidth(r); return 1.0 - smoothstep(width, width + w * 1.5, abs(r - at)); }
void main() {
  float r = length(vP * vec2(1.0, 0.86)), closing = mix(${OUTER.toFixed(2)}, ${RADIUS.toFixed(2)}, uBeat);
  float target = line(r, ${RADIUS.toFixed(2)}, 0.028) * 0.5, moving = line(r, closing, 0.03) * smoothstep(0.1, 0.75, uBeat);
  float pulse = line(r, ${RADIUS.toFixed(2)} + (1.0 - uFlash) * 0.3, 0.05) * uFlash;
  float a = max(max(target, moving), pulse) * uAlpha; if (a < 0.01) discard;
  gl_FragColor = vec4(mix(vec3(0.03, 0.09, 0.2), uTone, max(uFlash, step(0.9, uBeat))), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
export type BeatTone = 'neutral' | 'good' | 'bad'
const TONE: Record<BeatTone, string> = { neutral: '#0b2a55', good: '#0fa35a', bad: '#d8343c' }
export interface BeatView { beat: number; flash: number; tone: BeatTone; visible: boolean }

/** Thin ring on the snow around the skier that closes on the beat. Drawn in the world, so skis and poles stay in front. */
export class BeatRing extends THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  constructor() {
    super(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.ShaderMaterial({
      uniforms: { uBeat: { value: 0 }, uFlash: { value: 0 }, uAlpha: { value: 0 }, uTone: { value: new THREE.Color() } },
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }))
    this.rotation.order = 'YXZ'; this.renderOrder = 3; this.frustumCulled = false
  }
  /** Lies on the slope below the skier. */
  place(at: THREE.Vector3, heading: number, grade: number) { this.position.copy(at); this.position.y += 0.03; this.rotation.set(-Math.PI / 2 - Math.atan(grade), heading, 0) }
  show(view: BeatView, dt: number) {
    const u = this.material.uniforms, alpha = u.uAlpha!
    alpha.value += ((view.visible ? 0.85 : 0) - alpha.value) * Math.min(1, dt * 8); this.visible = alpha.value > 0.02
    u.uBeat!.value = view.beat; u.uFlash!.value = view.flash; (u.uTone!.value as THREE.Color).set(TONE[view.tone])
  }
  dispose() { this.removeFromParent(); this.geometry.dispose(); this.material.dispose() }
}
