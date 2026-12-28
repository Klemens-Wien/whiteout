import * as THREE from 'three'
import type { AthleteAssets } from './assets.ts'

export interface Kit { primary: string; secondary: string; accent: string; helmet: string; design: number; lens: string }
export const SKIN_TONES = ['#e2b196', '#d9a184', '#c98d6c', '#e8bfa8', '#b87a57', '#8a5638']
export const HAIR_COLORS = ['#2a1c14', '#4a3220', '#8a6a42', '#c2a068', '#15110f', '#7a3f22', '#5b4a3c']
export const EYE_COLORS = ['#4d6f8c', '#5a4632', '#56705a', '#3a2b20']

/** Palette slots written by tools/assets/build_athletes.py: colour, roughness, metalness. */
const SLOTS = 17
type Slot = [color: string, rough: number, metal: number]
export function palette(kit: Kit, skin: string, hair: string, eye: string, hat: string): Slot[] {
  return [
    [skin, 0.55, 0], [kit.primary, 0.62, 0], ['#17191c', 0.7, 0], ['#e9ecee', 0.42, 0.05], ['#1b1d20', 0.8, 0], [kit.helmet, 0.24, 0.05],
    ['#16181b', 0.38, 0.1], [kit.lens, 0.07, 0.95], ['#202327', 0.75, 0], [hair, 0.6, 0], ['#e6e2de', 0.22, 0], [eye, 0.15, 0],
    ['#050505', 0.08, 0], [hat, 0.85, 0], [kit.secondary, 0.62, 0], [kit.accent, 0.62, 0], ['#f2f3f4', 0.8, 0],
  ]
}
const paletteUniform = (p: Slot[]) => ({ value: Array.from({ length: SLOTS }, (_, i) => { const s = p[i]!, c = new THREE.Color(s[0]); return new THREE.Vector4(c.r, c.g, c.b, s[1]) }) })
const metalUniform = (p: Slot[]) => ({ value: p.map((s) => s[2]) })

/** Snow light wraps around everything outdoors: a soft bounce from below keeps figures readable. */
const BOUNCE = /* glsl */`
  float up_ = clamp(-normalize((vec4(normal, 0.) * viewMatrix).xyz).y * .5 + .5, 0., 1.);
  outgoingLight += diffuseColor.rgb * uBounce * up_ * up_;`
export const bounce = { value: new THREE.Color(0.1, 0.12, 0.15) }

export function gearMaterial(p: Slot[], bare = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })
  const u = { uPal: paletteUniform(p), uMet: metalUniform(p), uBounce: bounce, uBare: { value: bare ? 1 : 0 } }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float _matid; uniform vec4 uPal[${SLOTS}]; uniform float uMet[${SLOTS}]; uniform float uBare; varying vec4 vPal; varying float vMet;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nint id_ = int(_matid + .5); vPal = uPal[id_]; vMet = uMet[id_]; if (uBare > .5 && (id_ == 6 || id_ == 7)) transformed = vec3(0., 1.6, 0.);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPal; varying float vMet; uniform vec3 uBounce;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vPal.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPal.a;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMet;')
      .replace('#include <opaque_fragment>', BOUNCE + '\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'ne-gear'
  return m
}

export function suitMaterial(a: AthleteAssets, kit: Kit, loose: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: a.suitMasks[kit.design % a.suitMasks.length]!, normalMap: a.suitNormal, normalScale: new THREE.Vector2(loose ? 1.5 : 0.7, loose ? 1.5 : 0.7), roughness: loose ? 0.74 : 0.58 })
  const u = { uA: { value: new THREE.Color(kit.primary) }, uB: { value: new THREE.Color(kit.secondary) }, uC: { value: new THREE.Color(kit.accent) }, uBounce: bounce }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uA, uB, uC, uBounce;')
      .replace('#include <map_fragment>', `vec3 k_ = texture2D(map, vMapUv).rgb; diffuseColor.rgb = mix(mix(uA, uB, k_.r), uC, k_.g) * (.45 + .55 * k_.b);
        float weave_ = sin(vMapUv.x * 5200.) * sin(vMapUv.y * 5200.); diffuseColor.rgb *= 1. + weave_ * .04 * smoothstep(.0006, .0001, fwidth(vMapUv.x));`)
      .replace('#include <opaque_fragment>', `float rim_ = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += diffuseColor.rgb * rim_ * .12;` + BOUNCE + '\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'ne-suit'
  return m
}

export function headMaterial(a: AthleteAssets, p: Slot[], beard: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: a.headAlbedo, side: THREE.DoubleSide })
  const u = { uPal: paletteUniform(p), uMask: { value: a.headMask }, uBeard: { value: beard }, uBounce: bounce }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float _matid; uniform vec4 uPal[${SLOTS}]; varying vec4 vPal; varying float vSkin;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nint id_ = int(_matid + .5); vPal = uPal[id_]; vSkin = id_ == 0 ? 1. : 0.;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vPal; varying float vSkin; uniform sampler2D uMask; uniform vec4 uPal[${SLOTS}]; uniform float uBeard; uniform vec3 uBounce;`)
      .replace('#include <map_fragment>', `diffuseColor.rgb = vPal.rgb; vec3 mk_ = texture2D(uMask, vMapUv).rgb;
        if (vSkin > .5) { diffuseColor.rgb *= texture2D(map, vMapUv).rgb * 2.; diffuseColor.rgb = mix(diffuseColor.rgb, uPal[9].rgb * .7, mk_.r * .9); diffuseColor.rgb = mix(diffuseColor.rgb, uPal[9].rgb, mk_.g * uBeard * (.55 + .5 * mk_.b)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPal.a;')
      .replace('#include <opaque_fragment>', `if (vSkin > .5) { float sss_ = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.); outgoingLight += diffuseColor.rgb * vec3(.32, .09, .05) * sss_ * .6; }` + BOUNCE + '\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'ne-head'
  return m
}

// ---- bibs and skis -------------------------------------------------------------------------------
const bibCache = new Map<string, THREE.CanvasTexture>()
export function bibTexture(num: number | string, color = '#f4f5f6', ink = '#14171b', band = '#2b3036'): THREE.CanvasTexture {
  const key = `${num}|${color}|${ink}|${band}`
  let t = bibCache.get(key)
  if (t) return t
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = color; g.fillRect(0, 0, 1024, 256)
  g.fillStyle = band; g.fillRect(0, 196, 1024, 60); g.fillRect(0, 0, 1024, 10)
  const label = (x: number) => {
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.font = '800 132px "Archivo Variable", Arial, sans-serif'; g.fillText(String(num), x, 124)
    g.fillStyle = color; g.font = '700 34px "Archivo Variable", Arial, sans-serif'; g.fillText('NORDIC ELITE', x, 226)
  }
  label(512); label(0); label(1024)
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  if (bibCache.size > 90) { const k = bibCache.keys().next().value!; bibCache.get(k)!.dispose(); bibCache.delete(k) }
  bibCache.set(key, t)
  return t
}
const skiTexCache = new Map<string, THREE.CanvasTexture>()
export function skiTexture(a: string, b: string, brand: string, xc: boolean): THREE.CanvasTexture {
  const key = `${a}${b}${brand}${xc}`
  let t = skiTexCache.get(key)
  if (t) return t
  const c = document.createElement('canvas'); c.width = 64; c.height = 1024
  const g = c.getContext('2d')!
  g.fillStyle = a; g.fillRect(0, 0, 64, 1024)
  g.fillStyle = b; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 0); g.lineTo(64, 150); g.lineTo(0, 240); g.fill()
  g.beginPath(); g.moveTo(0, 1024); g.lineTo(64, 1024); g.lineTo(64, 830); g.lineTo(0, 900); g.fill()
  g.save(); g.translate(32, 380); g.rotate(-Math.PI / 2); g.fillStyle = b; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${xc ? 44 : 50}px "Archivo Variable", Arial`; g.fillText(brand, 0, 0); g.restore()
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 0, 4, 1024); g.fillRect(60, 0, 4, 1024)
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  skiTexCache.set(key, t)
  return t
}
let skiGeo: Record<string, THREE.BufferGeometry> = {}
/** Lofted ski: side cut, camber line, turned up shovel. Origin at the binding on the snow. */
export function skiGeometry(kind: 'jump' | 'xc'): THREE.BufferGeometry {
  if (skiGeo[kind]) return skiGeo[kind]
  const len = kind === 'jump' ? 2.46 : 1.9, front = kind === 'jump' ? 1.42 : 1.08, th = kind === 'jump' ? 0.014 : 0.016, N = 34
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let i = 0; i <= N; i++) {
    const q = i / N, z = front - q * len
    const w0 = kind === 'jump' ? 0.0525 + 0.004 * Math.cos(q * Math.PI * 2) : 0.0215 + 0.0015 * Math.cos(q * Math.PI * 2)
    const tip = Math.min(1, q / 0.055), tail = Math.min(1, (1 - q) / 0.02)
    const w = w0 * Math.sqrt(1 - (1 - tip) ** 2) * (0.75 + 0.25 * tail) + 0.002
    const up = kind === 'jump' ? 0.16 * Math.max(0, 1 - q / 0.16) ** 2 : 0.11 * Math.max(0, 1 - q / 0.13) ** 2, t = th * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0, q * 1.02 - 0.01))) ** 0.5)
    pos.push(-w, up, z, w, up, z, -w * 0.94, up + t, z, w * 0.94, up + t, z, -w, up, z, w, up, z, -w * 0.94, up + t, z, w * 0.94, up + t, z)
    uv.push(0, 1, 0, 1, 0, 1 - q, 1, 1 - q, 0.02, 0.5, 0.02, 0.5, 0.02, 0.5, 0.02, 0.5)
    if (i < N) { const a = i * 8, b = a + 8; const quad = (p: number, r: number) => idx.push(a + p, b + p, a + r, a + r, b + p, b + r); quad(2, 3); quad(1, 0); quad(6, 4); quad(5, 7) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
  // binding block
  const flat = g.toNonIndexed(); flat.computeVertexNormals()
  const box = new THREE.BoxGeometry(kind === 'jump' ? 0.075 : 0.05, 0.02, 0.24).translate(0, 0.022, -0.01).toNonIndexed()
  const u2 = box.getAttribute('uv') as THREE.BufferAttribute; for (let i = 0; i < u2.count; i++) u2.setXY(i, 0.5, 0.02)
  const merged = new THREE.BufferGeometry()
  for (const k of ['position', 'normal', 'uv'] as const) { const A = flat.getAttribute(k).array as Float32Array, B = box.getAttribute(k).array as Float32Array; const o = new Float32Array(A.length + B.length); o.set(A); o.set(B, A.length); merged.setAttribute(k, new THREE.BufferAttribute(o, k === 'uv' ? 2 : 3)) }
  skiGeo[kind] = merged
  return merged
}
let poleGeo: THREE.BufferGeometry | null = null
/** Pole with grip at the origin, tip along -y. */
export function poleGeometry(len = 1.52): THREE.BufferGeometry {
  if (poleGeo) return poleGeo
  const parts = [new THREE.CylinderGeometry(0.0085, 0.0045, len, 6).translate(0, -len / 2 + 0.04, 0), new THREE.CylinderGeometry(0.013, 0.012, 0.15, 7).translate(0, 0.0, 0), new THREE.ConeGeometry(0.026, 0.05, 7).translate(0, -len + 0.07, 0.008)].map((g) => g.toNonIndexed())
  const out = new THREE.BufferGeometry()
  for (const k of ['position', 'normal'] as const) { const arr = parts.flatMap((g) => Array.from(g.getAttribute(k).array)); out.setAttribute(k, new THREE.Float32BufferAttribute(arr, 3)) }
  poleGeo = out
  return out
}
export const disposeShared = () => { skiGeo = {}; poleGeo = null }
