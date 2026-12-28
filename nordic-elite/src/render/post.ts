import { BlendFunction, BloomEffect, DepthOfFieldEffect, Effect, EffectAttribute, EffectComposer, EffectPass, RenderPass, SMAAEffect, VignetteEffect, type Pass } from 'postprocessing'
import * as THREE from 'three'
import { smoothstep } from '../sim/math.ts'
import { GradeEffect } from './grade.ts'
import type { Atmosphere } from './world/atmosphere.ts'
import type { VenueScene } from './world/VenueScene.ts'

const SHAFTS = /* glsl */ `
uniform vec3 uSun, uTint;
void mainImage(const in vec4 i, const in vec2 uv, const in float depth, out vec4 o) {
  o = i; if (uSun.z <= 0.001) return;
  vec2 way = uSun.xy - uv; float dist = length(way * vec2(aspect, 1.0)); way *= min(1.0, 0.7 / max(dist, 0.001)) / 22.0;
  vec2 p = uv + way * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); float open = 0.0, weight = 1.0, all = 0.0;
  for (int k = 0; k < 22; k++) { vec2 e = step(vec2(0.0), p) * step(p, vec2(1.0)); open += weight * mix(0.35, step(0.999999, readDepth(clamp(p, 0.0, 1.0))), e.x * e.y); all += weight; weight *= 0.95; p += way; }
  o.rgb += uTint * (uSun.z * open / all * exp(-dist * 2.4));
}`
/** Light that streams past trees and buildings when the camera looks towards the sun. */
class SunShafts extends Effect {
  private at = new THREE.Vector3(); private ahead = new THREE.Vector3()
  constructor() { super('SunShafts', SHAFTS, { attributes: EffectAttribute.DEPTH, uniforms: new Map<string, THREE.Uniform>([['uSun', new THREE.Uniform(new THREE.Vector3())], ['uTint', new THREE.Uniform(new THREE.Color())]]) }) }
  aim(camera: THREE.Camera, a: Atmosphere) {
    const { at } = this, facing = camera.getWorldDirection(this.ahead).dot(a.sunDir); at.copy(camera.position).addScaledVector(a.sunDir, 1000).project(camera)
    const seen = facing > 0 ? smoothstep(1.9, 0.9, Math.max(Math.abs(at.x), Math.abs(at.y))) : 0
    this.uniforms.get('uSun')!.value.set(at.x / 2 + 0.5, at.y / 2 + 0.5, seen * a.sunlight * (a.night ? 0 : 1)); this.uniforms.get('uTint')!.value.copy(a.sunColor).multiplyScalar(0.55 / a.exposure)
  }
}

/** Picture chain of the levels Hoch and Ultra: ambient occlusion, soft background for portraits, sun shafts, bloom, grade. */
export class Post {
  private composer: EffectComposer; private scenePass: RenderPass; private shafts = new SunShafts(); private lens: DepthOfFieldEffect; private lensPass: EffectPass
  constructor(gl: THREE.WebGLRenderer, venue: VenueScene, camera: THREE.PerspectiveCamera) {
    const c = this.composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: Math.min(4, gl.capabilities.maxSamples) }), size = gl.getSize(new THREE.Vector2())
    this.scenePass = new RenderPass(venue.scene, camera)
    this.lens = new DepthOfFieldEffect(camera, { worldFocusDistance: 5, worldFocusRange: 4, bokehScale: 2, resolutionScale: 0.5 }); this.lensPass = new EffectPass(camera, this.lens); this.lensPass.enabled = false
    const bloom = new BloomEffect({ intensity: 0.32, luminanceThreshold: 1.25, luminanceSmoothing: 0.4, mipmapBlur: true, radius: 0.72 })
    c.addPass(this.scenePass); c.addPass(this.lensPass); c.addPass(new EffectPass(camera, this.shafts, bloom, new GradeEffect(), new VignetteEffect({ darkness: 0.36, offset: 0.32, blendFunction: BlendFunction.NORMAL }), new SMAAEffect())); c.setSize(size.x, size.y)
  }
  /** Adds the occlusion pass. Its code is only fetched on the levels that use it. */
  async occlusion(venue: VenueScene, camera: THREE.PerspectiveCamera, fine: boolean) {
    const { N8AOPostPass } = await import('n8ao'), pass = new N8AOPostPass(venue.scene, camera, 1, 1), o = pass.configuration
    o.aoRadius = 1.1; o.distanceFalloff = 0.6; o.intensity = 2.4; o.color = new THREE.Color('#0a1424'); o.halfRes = !fine; o.gammaCorrection = false; o.transparencyAware = false; o.aoSamples = fine ? 16 : 10; o.denoiseSamples = fine ? 8 : 6; o.denoiseRadius = 10
    this.composer.addPass(pass as Pass, 1)
  }
  setSize(w: number, h: number) { this.composer.setSize(w, h) }
  /** `blur` 0 keeps everything sharp, `sharpAt` is the distance of the subject in metres. */
  focus(blur: number, sharpAt: number) {
    this.lensPass.enabled = blur > 0; if (!blur) return
    this.lens.bokehScale = blur; this.lens.cocMaterial.worldFocusDistance = sharpAt; this.lens.cocMaterial.worldFocusRange = Math.max(2.2, sharpAt * 0.9)
  }
  render(venue: VenueScene, camera: THREE.PerspectiveCamera, dt: number) { this.shafts.aim(camera, venue.atm); this.composer.render(dt) }
  dispose() { this.composer.dispose() }
}
