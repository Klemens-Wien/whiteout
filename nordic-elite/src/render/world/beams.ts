import * as THREE from 'three'
import { ATM, GLSL_ATM } from './air.ts'
import { air } from './windField.ts'

const VERTEX = /* glsl */ `
attribute vec3 aFrom, aTo; varying vec2 vU; varying vec3 vAt; varying float vLen;
void main() {
  vec3 way = aTo - aFrom, at = aFrom + way * position.x * 0.94; vLen = length(way); vec3 side = normalize(cross(way, at - cameraPosition)); float wide = 1.7 + vLen * 0.21 * position.x;
  vU = position.xy; vAt = at + side * wide * position.y; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`
const FRAGMENT = /* glsl */ `
uniform vec3 uCol; uniform float uMist; uniform vec3 uCreep; varying vec2 vU; varying vec3 vAt; varying float vLen; ${GLSL_ATM}
void main() {
  float d = length(vAt - cameraPosition), edge = 1.0 - vU.y * vU.y, body = edge * edge * pow(1.0 - vU.x, 1.35) * smoothstep(0.0, 0.03, vU.x);
  float smoke = 0.55 + 0.9 * airNoise(vAt.xz * 0.22 + vec2(vAt.y * 0.31, uCreep.y * 0.16)) * airNoise(vAt.zy * 0.5 - uCreep.y * 0.1);
  float a = body * smoke * uMist * smoothstep(1.5, 12.0, d); gl_FragColor = vec4(uCol * a * (1.0 - airAmount(cameraPosition, (vAt - cameraPosition) / d, d).g * 0.8), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
export type Beam = [from: THREE.Vector3, to: THREE.Vector3]
/** Light of the flood masts that hangs in cold, misty or snowy air. */
export class LightBeams extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  constructor(list: Beam[]) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2])
    g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(([a]) => a.toArray())), 3)); g.setAttribute('aTo', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(([, b]) => b.toArray())), 3)); g.instanceCount = list.length
    super(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uCreep: air.uCreep, uAtm: { value: ATM }, uCol: { value: new THREE.Color('#dfe8ff') }, uMist: { value: 0 } } }))
    this.frustumCulled = false; this.renderOrder = 17; this.visible = false
  }
  /** mist = how much the air holds, 0..1. */
  show(mist: number, exposure: number) { this.visible = mist > 0.01; this.material.uniforms.uMist!.value = mist; this.material.uniforms.uCol!.value.set('#dfe8ff').multiplyScalar(0.62 / exposure) }
  dispose() { this.geometry.dispose(); this.material.dispose() }
}
