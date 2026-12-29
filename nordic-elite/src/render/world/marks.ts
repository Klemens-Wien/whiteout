import * as THREE from 'three'

/**
 * Tracks that skis and poles really leave: a picture of the snow from above that travels with the action.
 * Red = depth of the groove, green = rim thrown up beside it. It wraps around, so moving costs only the new strip.
 * uMarks = middle of the covered square in x and z, its side in metres (0 = off), size of a pixel in metres.
 */
export const marks = { tMarks: { value: null as THREE.Texture | null }, uMarks: { value: new THREE.Vector4(0, 0, 0, 1) } }
/** `pressed` changes colour and normal of snow; it needs snowPos, snowMask, diffuseColor and normal. */
export const GLSL_MARKS = /* glsl */ `
uniform sampler2D tMarks; uniform vec4 uMarks;
void pressed(vec3 p, float mask, inout vec3 color, inout vec3 n) {
  if (uMarks.z < 1.0 || mask < 0.1) return;
  vec2 off = abs(p.xz - uMarks.xy); float inside = smoothstep(uMarks.z * 0.5 - 0.2, uMarks.z * 0.5 - 3.0, max(off.x, off.y)); if (inside <= 0.0) return;
  float px = length(fwidth(p)), show = inside * mask * min(1.0, 0.05 / px), e = max(uMarks.w, min(px * 0.7, 0.05)); vec2 u = p.xz / uMarks.z, d = vec2(e / uMarks.z, 0.0);
  vec2 here = textureLod(tMarks, u, 0.0).rg; float gx = textureLod(tMarks, u + d.xy, 0.0).r - textureLod(tMarks, u - d.xy, 0.0).r, gz = textureLod(tMarks, u + d.yx, 0.0).r - textureLod(tMarks, u - d.yx, 0.0).r;
  color *= 1.0 - here.r * 0.30 * show; color = mix(color, vec3(0.92, 0.95, 0.98), here.g * 0.35 * show);
  n = normalize(n + (viewMatrix * vec4(gx, 0.0, gz, 0.0)).xyz * 0.85 * show);
}`

const MOST = 768
const VERTEX = /* glsl */ `
attribute vec4 aLine, aLook; uniform float uSide; varying vec2 vAt; varying vec3 vLook;
void main() {
  vec2 d = aLine.zw - aLine.xy; float len = length(d), reach = aLook.x * 0.5 + 0.055; d = len > 1e-4 ? d / len : vec2(0.0, 1.0);
  vec2 mid = (aLine.xy + aLine.zw) * 0.5; vAt = vec2(position.x * (len * 0.5 + (aLook.x > 0.0 && len < 1e-3 ? reach : 0.012)), position.y * reach); vLook = vec3(aLook.xy, step(len, 1e-3));
  vec2 p = mid + d * vAt.x + vec2(-d.y, d.x) * vAt.y; gl_Position = vec4((p / uSide - floor(mid / uSide) + aLook.zw) * 2.0 - 1.0, 0.0, 1.0);
}`
const FRAGMENT = /* glsl */ `
varying vec2 vAt; varying vec3 vLook;
void main() { float r = vLook.z > 0.5 ? length(vAt) : abs(vAt.y), half_ = vLook.x * 0.5; gl_FragColor = vec4(smoothstep(half_ + 0.012, half_ - 0.010, r) * vLook.y, smoothstep(0.045, 0.0, abs(r - half_ - 0.025)) * vLook.y * 0.9, 0.0, 1.0); }`

export class SnowMarks {
  private target: THREE.WebGLRenderTarget; private scene = new THREE.Scene(); private eye = new THREE.Camera()
  private line = new Float32Array(MOST * 4); private look = new Float32Array(MOST * 4); private count = 0
  private mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private fade: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private at = new THREE.Vector2(NaN, NaN); private side: number; private pixels: number; private worn = 0
  /** pixels = edge of the picture, side = edge of the covered square in metres. */
  constructor(pixels: number, side: number) {
    this.pixels = pixels; this.side = side
    this.target = new THREE.WebGLRenderTarget(pixels, pixels, { format: THREE.RGFormat, type: THREE.UnsignedByteType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false })
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2])
    g.setAttribute('aLine', new THREE.InstancedBufferAttribute(this.line, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aLook', new THREE.InstancedBufferAttribute(this.look, 4).setUsage(THREE.DynamicDrawUsage))
    const flat = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide } as const
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...flat, blendEquation: THREE.MaxEquation, uniforms: { uSide: { value: side } }, vertexShader: VERTEX, fragmentShader: FRAGMENT }))
    this.fade = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...flat, blendEquation: THREE.ReverseSubtractEquation, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(vec3(1.01 / 255.0), 0.0); }' }))
    this.mesh.frustumCulled = this.fade.frustumCulled = false; this.scene.add(this.mesh, this.fade)
    marks.tMarks.value = this.target.texture; marks.uMarks.value.set(0, 0, side, side / pixels)
  }
  /** Groove from one point to the next, in metres. */
  groove(x0: number, z0: number, x1: number, z1: number, { width, depth }: { width: number; depth: number }) {
    const { side } = this, reach = (Math.hypot(x1 - x0, z1 - z0) + width) / 2 + 0.08, u = (((x0 + x1) / 2) / side) % 1, v = (((z0 + z1) / 2) / side) % 1, edge = reach / side
    const fu = u < 0 ? u + 1 : u, fv = v < 0 ? v + 1 : v, across = [0, ...(fu < edge ? [1] : fu > 1 - edge ? [-1] : [])], along = [0, ...(fv < edge ? [1] : fv > 1 - edge ? [-1] : [])]
    for (const a of across) for (const b of along) if (this.count < MOST) { this.line.set([x0, z0, x1, z1], this.count * 4); this.look.set([width, depth, a, b], this.count * 4); this.count++ }
  }
  prick(x: number, z: number, look: { width: number; depth: number }) { this.groove(x, z, x, z, look) }
  /** Moves the square to the action, draws what has been added and lets old tracks fill up. `filling` = pixels of 255 per second. */
  render(r: THREE.WebGLRenderer, focus: THREE.Vector3, dt: number, filling: number) {
    const cell = (this.side / this.pixels) * 32, x = Math.round(focus.x / cell) * cell, z = Math.round(focus.z / cell) * cell, moved = x !== this.at.x || z !== this.at.y
    this.worn += filling * dt; const step = this.worn >= 1; if (!this.count && !moved && !step) return
    const before = r.getRenderTarget(), auto = r.autoClear, color = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), { target } = this; r.autoClear = false; r.setClearColor(0, 0)
    if (moved) { this.expose(r, x, z); this.at.set(x, z); marks.uMarks.value.x = x; marks.uMarks.value.y = z }
    target.scissorTest = false; r.setRenderTarget(target); this.fade.visible = step; if (step) this.worn = 0
    const g = this.mesh.geometry; g.instanceCount = this.count; this.mesh.visible = this.count > 0
    if (this.count) for (const name of ['aLine', 'aLook']) { const a = g.getAttribute(name) as THREE.InstancedBufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, this.count * 4); a.needsUpdate = true }
    r.render(this.scene, this.eye); this.count = 0
    r.setRenderTarget(before); r.setClearColor(color, alpha); r.autoClear = auto
  }
  /** Wipes the strips that enter the square. */
  private expose(r: THREE.WebGLRenderer, x: number, z: number) {
    const { side, pixels: n, target } = this, dx = x - this.at.x, dz = z - this.at.y; target.scissorTest = true
    const wipe = (a: number, b: number, c: number, d: number) => { target.scissor.set(a, c, b - a, d - c); r.setRenderTarget(target); r.clear(true, false, false) }
    if (!(Math.abs(dx) < side && Math.abs(dz) < side)) { wipe(0, n, 0, n); return }
    const strip = (from: number, size: number, cut: (a: number, b: number) => void) => { const a = ((Math.round((from / side) * n) % n) + n) % n, w = Math.round((size / side) * n); if (!w) return; cut(a, Math.min(n, a + w)); if (a + w > n) cut(0, a + w - n) }
    strip(dx > 0 ? this.at.x + side / 2 : x - side / 2, Math.abs(dx), (a, b) => wipe(a, b, 0, n)); strip(dz > 0 ? this.at.y + side / 2 : z - side / 2, Math.abs(dz), (a, b) => wipe(0, n, a, b))
  }
  dispose() { this.target.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.fade.geometry.dispose(); this.fade.material.dispose(); if (marks.tMarks.value === this.target.texture) { marks.tMarks.value = null; marks.uMarks.value.z = 0 } }
}
