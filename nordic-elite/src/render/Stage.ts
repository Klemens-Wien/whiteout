import { BlendFunction, BloomEffect, EffectComposer, EffectPass, RenderPass, SMAAEffect, VignetteEffect } from 'postprocessing'
import * as THREE from 'three'
import type { Venue } from '../data/venues.ts'
import { clamp, damp } from '../sim/math.ts'
import type { Conditions } from '../sim/wind.ts'
import { GradeEffect } from './grade.ts'
import { loadAthleteAssets } from './athlete/assets.ts'
import type { Part } from './world/realgeo.ts'
import { QUALITY, VenueScene, type Quality } from './world/VenueScene.ts'
import { WallFeed } from './world/videoWall.ts'

export interface Shot { pos: THREE.Vector3; look: THREE.Vector3; fov: number }
/** Renderer, camera and the loaded venue. Scenes move the camera through `aim`. */
export class Stage {
  gl: THREE.WebGLRenderer
  camera: THREE.PerspectiveCamera
  venue: VenueScene | null = null
  quality: Quality = QUALITY.medium
  t = 0
  focus = new THREE.Vector3()
  shadowRadius = 26
  shake = 0
  /** Moves the picture up by this share of the height (portrait play, where thumbs cover the lower part). */
  shift = 0
  height = 720
  /** Smoothed frame time and the resolution factor derived from it. */
  frameMs = 16; scale = 1
  private composer: EffectComposer | null = null
  private pass: RenderPass | null = null; 
  private feed: WallFeed | null = null
  private look = new THREE.Vector3()
  private cur: Shot = { pos: new THREE.Vector3(0, 5, 0), look: new THREE.Vector3(), fov: 45 }
  private slow = 0
  private loading: Promise<void> | null = null
  private key = ''
  constructor(gl: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
    this.gl = gl; this.camera = camera; camera.near = 0.12; camera.far = 11500
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.CustomToneMapping; gl.info.autoReset = true
  }
  async load(v: Venue, c: Conditions, q: Quality, progress: (f: number) => void, part: Part = 'race') {
    const key = v.id + (v.real ? part : '') + q.id + q.shadow
    while (this.loading) await this.loading
    if (this.key === key && this.venue) { this.venue.setConditions(c); this.expose(); progress(1); return }
    this.loading = (async () => {
      this.quality = q; await loadAthleteAssets(); progress(0.12)
      const old = this.venue; this.venue = null; old?.dispose()
      const s = await VenueScene.load(this.gl, v, c, q, part, (f) => progress(0.12 + f * 0.85))
      this.venue = s; this.key = key; this.setupPost(); this.setupFeed(s, q); this.expose(); progress(1)
    })()
    try { await this.loading } finally { this.loading = null }
  }
  private setupFeed(v: VenueScene, q: Quality) { this.feed?.dispose(); this.feed = q.feed && v.walls.length ? new WallFeed(...q.feed) : null; for (const w of v.walls) w.live = this.feed?.target.texture ?? null }
  private expose() { if (this.venue) this.gl.toneMappingExposure = this.venue.atm.exposure }
  private setupPost() {
    this.composer?.dispose(); this.composer = null
    if (!this.quality.post || !this.venue) return
    const c = this.composer = new EffectComposer(this.gl, { frameBufferType: THREE.HalfFloatType, multisampling: Math.min(4, this.gl.capabilities.maxSamples) })
    this.pass = new RenderPass(this.venue.scene, this.camera); 
    const bloom = new BloomEffect({ intensity: 0.32, luminanceThreshold: 1.25, luminanceSmoothing: 0.4, mipmapBlur: true, radius: 0.72 })
    c.addPass(this.pass); c.addPass(new EffectPass(this.camera, bloom, new GradeEffect(), new VignetteEffect({ darkness: 0.36, offset: 0.32, blendFunction: BlendFunction.NORMAL }), new SMAAEffect()))
    const s = this.gl.getSize(new THREE.Vector2()); c.setSize(s.x, s.y)
  }
  resize(w: number, h: number) { this.height = h * this.gl.getPixelRatio(); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.composer?.setSize(w, h) }
  /** Moves the camera. rate 0 = cut. In portrait the field of view widens so that the subject keeps its width. */
  aim(s: Shot, rate: number, dt: number) {
    const c = this.cur, k = rate <= 0 ? 1 : damp(0, 1, rate, dt)
    c.pos.lerp(s.pos, k); c.look.lerp(s.look, k); c.fov += (s.fov - c.fov) * k
    this.applyShot(c)
  }
  private applyShot(c: Shot) {
    const cam = this.camera, a = cam.aspect; cam.position.copy(c.pos); this.look.copy(c.look)
    if (this.venue) { const g = this.venue.geo.height(cam.position.x, cam.position.z) + 0.45; if (cam.position.y < g) cam.position.y = g }
    if (this.shake > 0.001) { const s = this.shake * 0.05; cam.position.x += Math.sin(this.t * 41) * s; cam.position.y += Math.sin(this.t * 53 + 1) * s }
    const fov = a < 1 ? clamp(2 * Math.atan(Math.tan((c.fov * Math.PI) / 360) * lerpPortrait(a)) * (180 / Math.PI), 20, 92) : c.fov
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix() }
    const sh = a < 0.9 ? this.shift : 0; if (sh > 0) cam.setViewOffset(1000, 1000, 0, sh * 1000, 1000, 1000); else if (cam.view?.enabled) cam.clearViewOffset()
    cam.lookAt(this.look); cam.updateMatrixWorld()
  }
  render(dt: number) {
    this.t += dt; this.shake *= Math.exp(-dt * 6)
    const v = this.venue; if (!v) { this.gl.setRenderTarget(null); this.gl.setClearColor('#14171b', 1); this.gl.clear(); return }
    v.update(this.t, dt, this.camera, this.focus, this.shadowRadius, this.height)
    this.feed?.render(this.gl, { scene: v.scene, camera: this.camera, focus: this.focus, ground: (x, z) => v.geo.height(x, z) }, v.walls)
    if (this.composer) { this.pass!.mainScene = v.scene; this.composer.render(dt) } else this.gl.render(v.scene, this.camera)
    // resolution follows the frame time: heavy scenes get softer instead of slower
    if (dt > 0 && dt < 0.2) { this.frameMs += (dt * 1000 - this.frameMs) * 0.04; this.slow += dt }
    if (this.slow > 1.6) { this.slow = 0; const want = this.frameMs > 21 ? this.scale * 0.88 : this.frameMs < 17.4 ? this.scale * 1.05 : this.scale, n = clamp(want, 0.55, 1); if (Math.abs(n - this.scale) > 0.02) { this.scale = n; this.onScale?.(n) } }
  }
  onScale: ((s: number) => void) | null = null
  dispose() { this.composer?.dispose(); this.feed?.dispose(); this.venue?.dispose(); this.venue = null; this.key = '' }
}
const lerpPortrait = (a: number) => 1 + (1 - a) * 0.95
