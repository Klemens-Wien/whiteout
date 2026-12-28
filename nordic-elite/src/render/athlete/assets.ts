import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import rigInfo from '../../../public/assets/models/athlete_rig.json'
import type { Gender } from '../../sim/athlete.ts'

export const ASSET = (p: string) => `${import.meta.env.BASE_URL}assets/${p}`
export type RigInfo = (typeof rigInfo)['m']
export const RIG = rigInfo as unknown as Record<Gender, RigInfo>

export interface AthleteAssets {
  meshes: Record<Gender, Record<string, THREE.BufferGeometry>>
  suitMasks: THREE.Texture[]; suitNormal: THREE.Texture; headAlbedo: THREE.Texture; headMask: THREE.Texture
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
  const g = await new GLTFLoader().loadAsync(ASSET('models/' + path))
  const out: Record<string, THREE.BufferGeometry> = {}
  g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) out[o.name.replace('m_', '')] = (o as THREE.Mesh).geometry })
  return out
}
export function loadAthleteAssets(): Promise<AthleteAssets> {
  cache ??= (async () => {
    const [m, w, s0, s1, s2, n, a, k] = await Promise.all([geometries('athlete_m.glb'), geometries('athlete_w.glb'), tex('suit_0.webp'), tex('suit_1.webp'), tex('suit_2.webp'), tex('suit_normal.webp'), tex('head_albedo.webp', false), tex('head_mask.webp')])
    ready = { meshes: { m, w }, suitMasks: [s0, s1, s2], suitNormal: n, headAlbedo: a, headMask: k }
    return ready
  })()
  return cache
}
