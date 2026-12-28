import * as THREE from 'three'
import { loadGltf } from '../gltf.ts'
import { ASSET } from './paths.ts'
import rigInfo from '../../../public/assets/models/athlete_rig.json'
import type { Gender } from '../../sim/athlete.ts'

export type RigInfo = (typeof rigInfo)['m']
export const RIG = rigInfo as unknown as Record<Gender, RigInfo>

export interface AthleteAssets {
  meshes: Record<Gender, Record<string, THREE.BufferGeometry>>
  suitShade: THREE.Texture; folds: Record<'jump' | 'xc', THREE.Texture>; headAlbedo: THREE.Texture; headMask: THREE.Texture; headNormal: THREE.Texture; bibFolds: THREE.Texture
}
/** Headwear sits outside the hair. */
function fit(M: Record<string, THREE.BufferGeometry>, g: Gender) {
  const z0 = RIG[g].joints.head![2] + 0.008
  for (const [k, f] of [['headband', 1.075], ['beanie', 1.06]] as const) { const p = M[k]?.getAttribute('position'); if (!p) continue; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * f, p.getY(i) + (k === 'beanie' ? 0.004 : 0), z0 + (p.getZ(i) - z0) * f); p.needsUpdate = true }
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
    const [m, w, s0, fj, fx, a, k, hn, bf] = await Promise.all([geometries('athlete_m.glb'), geometries('athlete_w.glb'), tex('suit_shade.webp'), tex('suit_jump_folds.webp'), tex('suit_xc_folds.webp'), tex('head_albedo.webp', false), tex('head_mask.webp'), tex('head_normal.webp'), tex('bib_folds.webp')])
    for (const g of ['m', 'w'] as const) fit({ m, w }[g], g)
    ready = { meshes: { m, w }, suitShade: s0, folds: { jump: fj, xc: fx }, headAlbedo: a, headMask: k, headNormal: hn, bibFolds: bf }
    return ready
  })()
  return cache
}
