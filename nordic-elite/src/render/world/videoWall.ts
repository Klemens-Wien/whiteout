import * as THREE from 'three'
import { drawFlag, nationByCode } from '../../data/nations.ts'

const FONT = "'Archivo Variable', Archivo, 'Helvetica Neue', Arial, sans-serif", W = 1024, H = 576
export interface BoardRow { l: string; r?: string; flag?: string; bold?: boolean }
/** What the big screen shows: a heading, up to six lines and a footer. */
export interface Board { title: string; tag?: string; rows: BoardRow[]; note?: string }

const LED = /* glsl */ `
  vec4 ui = texture2D(map, vMapUv); vec3 pic = texture2D(tLive, vMapUv).rgb * uLive; diffuseColor.rgb = mix(pic, ui.rgb, max(ui.a, 1.0 - uLive));
  vec2 dot_ = vMapUv * vec2(384.0, 216.0); float far_ = smoothstep(0.18, 0.55, fwidth(dot_.x)); diffuseColor.rgb *= mix(0.12 + 1.75 * smoothstep(0.52, 0.2, length(fract(dot_) - 0.5)), 1.0, far_);`

/** Big screen in the stadium: results over a dark ground, or over the live picture where the graphics level allows it. */
export class VideoWall {
  private canvas = document.createElement('canvas'); private tex: THREE.CanvasTexture; private shown = ''; private board: Board = { title: 'NORDIC ELITE', rows: [] }
  private u = { tLive: { value: null as THREE.Texture | null }, uLive: { value: 0 } }
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  constructor(w: number, h: number) {
    this.canvas.width = W; this.canvas.height = H; this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4
    const m = new THREE.MeshBasicMaterial({ map: this.tex, color: '#e6e6e6' })
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLive; uniform float uLive;').replace('#include <map_fragment>', LED) }
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); this.show(this.board)
  }
  /** Connects the picture of the stadium camera. */
  set live(t: THREE.Texture | null) { this.u.tLive.value = t; this.u.uLive.value = t ? 1 : 0; this.shown = ''; this.show(this.board) }
  show(b: Board) {
    const key = JSON.stringify(b); if (key === this.shown) return
    this.shown = key; this.board = b; const g = this.canvas.getContext('2d')!, live = this.u.uLive.value > 0
    this.ground(g, live); this.head(g, b); this.lines(g, b.rows, live)
    if (b.note) { g.fillStyle = 'rgba(8,20,42,.86)'; g.fillRect(0, H - 58, W, 58); g.fillStyle = '#c9d6ea'; g.font = `600 30px ${FONT}`; g.textAlign = 'left'; g.fillText(b.note, 36, H - 28, W - 72) }
    this.tex.needsUpdate = true
  }
  private ground(g: CanvasRenderingContext2D, live: boolean) {
    g.clearRect(0, 0, W, H); g.textBaseline = 'middle'; if (live) return
    const l = g.createLinearGradient(0, 0, W, H); l.addColorStop(0, '#081730'); l.addColorStop(0.55, '#0f3468'); l.addColorStop(1, '#0a1f42'); g.fillStyle = l; g.fillRect(0, 0, W, H)
    g.save(); g.globalAlpha = 0.1; g.fillStyle = '#8fc0ff'; for (let i = 0; i < 5; i++) { const x = 560 + i * 120; g.beginPath(); g.moveTo(x, H); g.lineTo(x + 250, 0); g.lineTo(x + 300, 0); g.lineTo(x + 50, H); g.fill() } g.restore()
  }
  private head(g: CanvasRenderingContext2D, b: Board) {
    if (!b.rows.length) { g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = `900 118px ${FONT}`; g.fillText(b.title, W / 2, H / 2 - 10, 940); return }
    g.fillStyle = 'rgba(8,20,42,.92)'; g.fillRect(0, 0, W, 88); g.fillStyle = '#c4142c'; g.fillRect(0, 88, W, 7)
    g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.font = `900 50px ${FONT}`; g.fillText(b.title, 36, 48, 640); if (b.tag) { g.textAlign = 'right'; g.fillStyle = '#9cc4ff'; g.font = `700 38px ${FONT}`; g.fillText(b.tag, W - 36, 48, 300) }
  }
  private lines(g: CanvasRenderingContext2D, rows: BoardRow[], live: boolean) {
    const w = live ? 520 : W - 72, x = 36
    rows.slice(0, 6).forEach((r, i) => {
      const y = 116 + i * 66; g.fillStyle = r.bold ? 'rgba(196,20,44,.92)' : i % 2 ? 'rgba(16,38,74,.84)' : 'rgba(10,26,54,.84)'; g.fillRect(x, y, w, 60)
      let from = x + 18; if (r.flag) { drawFlag(g, nationByCode(r.flag).flag, from, y + 13, 51, 34); from += 68 }
      const right = r.r ? 170 : 0; g.fillStyle = '#ffffff'; g.font = `${r.bold ? 800 : 650} 36px ${FONT}`; g.textAlign = 'left'; g.fillText(r.l, from, y + 32, x + w - from - 18 - right); if (r.r) { g.textAlign = 'right'; g.fillText(r.r, x + w - 18, y + 32, right) }
    })
  }
  dispose() { this.tex.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose() }
}

export interface FeedView { scene: THREE.Scene; camera: THREE.PerspectiveCamera; focus: THREE.Vector3; ground: (x: number, z: number) => number }
/** Second camera beside the athlete whose picture runs on the big screen. It only films while the screen is in view. */
export class WallFeed {
  target: THREE.WebGLRenderTarget
  private cam = new THREE.PerspectiveCamera(30, 16 / 9, 0.3, 9000); private last = new THREE.Vector3(); private way = new THREE.Vector3(0.4, 0, 0.9); private wait = 1e3; private every: number
  private frustum = new THREE.Frustum(); private m = new THREE.Matrix4(); private ball = new THREE.Sphere(new THREE.Vector3(), 8)
  constructor(height: number, every: number) { this.every = every; this.target = new THREE.WebGLRenderTarget(Math.round((height * 16) / 9), height, { type: THREE.HalfFloatType, samples: 2 }) }
  render(gl: THREE.WebGLRenderer, v: FeedView, walls: VideoWall[]) {
    this.follow(v.focus); if (++this.wait < this.every) return
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(v.camera.projectionMatrix, v.camera.matrixWorldInverse))
    const seen = walls.some((w) => { w.mesh.getWorldPosition(this.ball.center); return this.ball.center.distanceTo(v.camera.position) < 260 && this.frustum.intersectsSphere(this.ball) }); if (!seen) return
    this.wait = 0; const { cam } = this, side = this.way.x > 0 ? 1 : -1
    cam.position.copy(v.focus).addScaledVector(this.way, 7.5); cam.position.x += this.way.z * 3.2 * side; cam.position.z -= this.way.x * 3.2 * side; cam.position.y = Math.max(cam.position.y + 1.5, v.ground(cam.position.x, cam.position.z) + 1.1)
    cam.lookAt(v.focus.x, v.focus.y + 0.6, v.focus.z); const shadows = gl.shadowMap.autoUpdate
    for (const w of walls) w.mesh.visible = false
    gl.shadowMap.autoUpdate = false; gl.setRenderTarget(this.target); gl.clear(); gl.render(v.scene, cam); gl.setRenderTarget(null); gl.shadowMap.autoUpdate = shadows
    for (const w of walls) w.mesh.visible = true
  }
  private follow(at: THREE.Vector3) { const d = this.last.subVectors(at, this.last), n = Math.hypot(d.x, d.z); if (n > 0.01 && n < 3) this.way.lerp(d.setY(0).multiplyScalar(1 / n), 0.08).normalize(); this.last.copy(at) }
  dispose() { this.target.dispose() }
}
