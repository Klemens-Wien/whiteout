import * as THREE from 'three'
import { loadGltf } from '../gltf.ts'
import rigInfo from '../../../public/assets/models/athlete_rig.json'
import type { Gender } from '../../sim/athlete.ts'

export const ASSET = (p: string) => `${import.meta.env.BASE_URL}assets/${p}`
export type RigInfo = (typeof rigInfo)['m']
export const RIG = rigInfo as unknown as Record<Gender, RigInfo>

export interface AthleteAssets {
  meshes: Record<Gender, Record<string, THREE.BufferGeometry>>
  suitShade: THREE.Texture; suitNormal: THREE.Texture; headAlbedo: THREE.Texture; headMask: THREE.Texture
}
/** Headwear sits outside the hair of every hairstyle. */
function fit(M: Record<string, THREE.BufferGeometry>, g: Gender) {
  const z0 = RIG[g].joints.head![2] + 0.008
  for (const [k, f] of [['headband', 1.075], ['beanie', 1.06], ['hair1', 1.025], ['hair2', 1.025], ['hair3', 1.025]] as const) { const p = M[k]?.getAttribute('position'); if (!p) continue; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * f, p.getY(i) + (k === 'beanie' ? 0.004 : 0), z0 + (p.getZ(i) - z0) * f); p.needsUpdate = true }
  // the neck of the female head runs down into the collar, otherwise its cut edge shows (the male suit mesh carries the neck)
  if (g === 'w') {
    const hp = M.head!.getAttribute('position'); let low = 9; for (let i = 0; i < hp.count; i++) low = Math.min(low, hp.getY(i))
    for (let i = 0; i < hp.count; i++) { const d = hp.getY(i) - low; if (d < 0.02 && hp.getZ(i) < 0.1) { const k = 1 - d / 0.02, cz = 0.029; hp.setXYZ(i, hp.getX(i) * (1 - 0.06 * k), hp.getY(i) - 0.034 * Math.sqrt(k), cz + (Math.min(hp.getZ(i), cz + 0.058) - cz) * (1 - 0.06 * k)) } }
    hp.needsUpdate = true
  } else {
    // close the seam under the chin: the neck part of the suit mesh reaches slightly into the head
    const sp = M.suit!.getAttribute('position')
    for (let i = 0; i < sp.count; i++) if (Math.abs(sp.getX(i)) < 0.09 && sp.getY(i) > 1.59) { const k = Math.min(1, (sp.getY(i) - 1.59) / 0.016), cz = sp.getZ(i) > 0.08 ? 0.09 : 0.034; sp.setXYZ(i, sp.getX(i) * (1 - 0.03 * k), sp.getY(i) + 0.013 * k, cz + (sp.getZ(i) - cz) * (1 - 0.03 * k)) }
    sp.needsUpdate = true
  }
  // the knitted collar follows the neck instead of the jaw
  const [z, rx, rz, y0, y1] = g === 'm' ? [0.034, 0.0705, 0.068, 1.572, 1.62] : [0.029, 0.061, 0.065, 1.42, 1.466], out = new Set<THREE.BufferGeometry>()
  for (const k of ['gear_xc', 'gear_jump']) {
    const geo = M[k]; if (!geo || out.has(geo)) continue; out.add(geo); const p = geo.getAttribute('position'), id = geo.getAttribute('_matid'), at: number[] = []
    for (let i = 0; i < p.count; i++) if (Math.round(id.getX(i)) === 14 && p.getY(i) > y0 - 0.02 && Math.abs(p.getX(i)) < 0.09) at.push(i)
    if (!at.length) continue
    const lo = Math.min(...at.map((i) => p.getY(i))), hi = Math.max(...at.map((i) => p.getY(i))), zs = at.map((i) => p.getZ(i)), mz = (Math.min(...zs) + Math.max(...zs)) / 2
    for (const i of at) { const a = Math.atan2(p.getX(i), p.getZ(i) - mz), v = (p.getY(i) - lo) / (hi - lo), r = 1 + 0.07 * (1 - v) ** 2; p.setXYZ(i, Math.sin(a) * rx * r, y0 + (y1 - 0.007 * Math.cos(a) - y0) * v, z + Math.cos(a) * rz * r) }
    p.needsUpdate = true
  }
}
// ---- national suits: one grey sheet per nation, columns jump | ski, rows = three colour regions ---------------------
const S = 512, sheets = new Map<string, Promise<Uint8ClampedArray>>(), decoded = new Map<string, Uint8ClampedArray>(), masks = new Map<string, THREE.DataTexture>()
function sheet(code: string) {
  let p = sheets.get(code)
  if (!p) sheets.set(code, (p = new Promise((ok, no) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = S * 2; c.height = S * 3; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, S * 2, S * 3).data; decoded.set(code, d); ok(d) }; im.onerror = () => no(new Error('Anzug ' + code)); im.src = ASSET(`suits/${code}.webp`) })))
  return p
}
/** Pattern of a national suit. Shows the base colour until the sheet has arrived. */
export function suitMask(code: string, disc: 'jump' | 'xc'): THREE.DataTexture {
  const key = code + disc, have = masks.get(key); if (have) return have
  const d = new Uint8Array(S * S * 4), t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; masks.set(key, t)
  const fill = (px: Uint8ClampedArray) => { const x0 = disc === 'jump' ? 0 : S; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = ((S - 1 - y) * S + x) * 4; for (let c = 0; c < 3; c++) d[o + c] = px[((y + c * S) * S * 2 + x + x0) * 4]!; d[o + 3] = 255 } t.needsUpdate = true }
  const have2 = decoded.get(code); if (have2) fill(have2); else void sheet(code).then(fill).catch(() => { sheets.delete(code); masks.delete(key) })
  return t
}
export const suitsReady = (codes: string[]) => Promise.all([...new Set(codes)].map(sheet))

let cache: Promise<AthleteAssets> | null = null
let ready: AthleteAssets | null = null
export const athleteAssets = () => ready

async function tex(path: string, srgb = false) {
  const t = await new THREE.TextureLoader().loadAsync(ASSET('textures/' + path))
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.anisotropy = 4; t.flipY = true
  return t
}
/** The GLB uses v up (OBJ convention), hence flipY textures and no uv conversion. */
async function geometries(path: string) {
  const g = await loadGltf(ASSET('models/' + path))
  const out: Record<string, THREE.BufferGeometry> = {}
  g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) out[o.name.replace('m_', '')] = (o as THREE.Mesh).geometry })
  return out
}
export function loadAthleteAssets(): Promise<AthleteAssets> {
  cache ??= (async () => {
    const [m, w, s0, n, a, k] = await Promise.all([geometries('athlete_m.glb'), geometries('athlete_w.glb'), tex('suit_shade.webp'), tex('suit_normal.webp'), tex('head_albedo.webp', false), tex('head_mask.webp')])
    for (const g of ['m', 'w'] as const) fit({ m, w }[g], g)
    ready = { meshes: { m, w }, suitShade: s0, suitNormal: n, headAlbedo: a, headMask: k }
    return ready
  })()
  return cache
}
