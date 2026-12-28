import * as THREE from 'three'
import type { Gender, Look } from '../../sim/athlete.ts'
import { damp } from '../../sim/math.ts'
import { athleteAssets } from './assets.ts'
import { EYE_COLORS, HAIR_COLORS, SKIN_TONES, bibMaterial, bibTexture, gearMaterial, headMaterial, palette, poleGeometry, skiGeometry, skiTexture, suitMaterial, SKI_STYLES, type BibStyle, type Kit } from './materials.ts'
import { blend, copyPose, pose, type Pose } from './pose.ts'
import { Rig } from './Rig.ts'

export type Outfit = 'jump' | 'xc' | 'podium'
export interface AthleteOptions { gender: Gender; outfit: Outfit; kit: Kit; look: Look; bib?: number | string; bibStyle?: BibStyle; hair?: number; ski?: number; hat?: boolean; /** Without glasses, for pictures. */ bare?: boolean }

const HAIRCUTS: Record<Gender, string[]> = { m: ['crop', 'part', 'short', 'back', 'fringe', 'curl', 'crop'], w: ['tail', 'braid', 'bun', 'tail'] }
const BEARDS = [0.12, 0, 0.45, 0.2, 0, 0.85, 0.3]
/** Every face blends two of eight head shapes, picked from the look of the athlete. */
function features(look: Look): [number, number][] {
  const east = look.skin % 6 === 3 && look.hairColor % 7 === 4, own = (look.face + (look.hair % 2) * 5) % 8, second = (look.face * 3 + look.hair + look.hairColor * 2 + 1) % 8
  if (east) return own === 3 ? [[3, 1]] : [[3, 0.85], [own, 0.4]]
  const a = own === 3 ? 6 : own, b = second === 3 || second === a ? (a + 2) % 8 : second
  return [[a, 0.85], [b === 3 ? 7 : b, b === 3 && a === 7 ? 0.85 : 0.45]]
}
/** Skinned athlete with three detail levels. `update` eases the skeleton towards the requested pose. */
export class AthleteModel extends THREE.Group {
  rig: Rig
  current: Pose = pose({})
  private target: Pose = pose({})
  private near = new THREE.Group()
  private lods: THREE.SkinnedMesh[] = []
  private poles: THREE.Object3D[] = []
  private mats: THREE.Material[] = []
  private first = true
  level = 0
  readonly opts: AthleteOptions
  constructor(opts: AthleteOptions) {
    super()
    this.opts = opts
    const a = athleteAssets()
    if (!a) throw new Error('athlete assets not loaded')
    this.rig = new Rig(opts.gender)
    this.add(this.rig.root)
    const { kit, look, gender } = opts, G = a.meshes[gender], jump = opts.outfit === 'jump'
    const skin = SKIN_TONES[look.skin % SKIN_TONES.length]!, pal = palette(kit, skin, HAIR_COLORS[look.hairColor % HAIR_COLORS.length]!, EYE_COLORS[(look.face + look.hairColor) % EYE_COLORS.length]!, kit.primary)
    const gear = gearMaterial(pal, kit, gender, opts.outfit === 'podium' || !!opts.bare, !jump, opts.outfit === 'xc' && !(opts.hat ?? (look.hair % 3 === 2 && gender === 'm'))), suit = suitMaterial(a, kit, gender, jump ? 'jump' : 'xc', skin), head = headMaterial(a, pal, gender === 'm' ? BEARDS[(look.face + look.hair * 2) % BEARDS.length]! : 0)
    const bib = bibMaterial(a, bibTexture(opts.bib ?? 1, opts.bibStyle))
    this.mats.push(gear, suit, head, bib)
    const add = (geo: THREE.BufferGeometry | undefined, mat: THREE.Material, parent: THREE.Object3D) => {
      if (!geo) return null
      const m = new THREE.SkinnedMesh(geo, mat)
      m.bind(this.rig.skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true
      parent.add(m)
      return m
    }
    const h = add(G.head, head, this.near)!
    for (const [face, weight] of features(look)) h.morphTargetInfluences![h.morphTargetDictionary![`face${face + 1}`]!] = weight
    const s = add(G.suit, suit, this.near)!
    s.morphTargetInfluences![s.morphTargetDictionary!.loose!] = jump ? 1 : 0.12
    s.morphTargetInfluences![s.morphTargetDictionary!.stocky!] = THREE.MathUtils.clamp(look.build, 0, 1) * 0.6
    if (opts.outfit !== 'podium') add(G[jump ? 'gear_jump' : 'gear_xc'], gear, this.near)
    else add(G.gear_xc, gear, this.near)
    if (opts.bib !== undefined) add(G.bib, bib, this.near)
    if (!jump) {
      const beanie = opts.hat ?? (opts.outfit === 'xc' && look.hair % 3 === 2 && gender === 'm')
      if (opts.outfit === 'xc' || beanie) add(beanie ? G.beanie : G.headband, gear, this.near)
      const cut = HAIRCUTS[gender][(opts.hair ?? look.hair) % HAIRCUTS[gender].length]!
      if (!beanie && cut !== 'short') add(G['hair_' + cut], gear, this.near)
    }
    this.add(this.near)
    const lodKind = jump ? 'jump' : 'xc'
    for (const n of [1, 2]) { const m = add(G[`lod${n}_${lodKind}`], gear, this); if (m) { m.visible = false; this.lods.push(m) } }
    // skis and poles
    const sk = jump ? 'jump' : 'xc', [sa, sb, brand] = SKI_STYLES[(opts.ski ?? look.face * 3 + look.hair + look.hairColor) % SKI_STYLES.length]!, skiMat = new THREE.MeshStandardMaterial({ map: skiTexture(sa, sb, brand, !jump), roughness: 0.32, metalness: 0.05 })
    this.mats.push(skiMat)
    for (const o of [this.rig.skiL, this.rig.skiR]) { const m = new THREE.Mesh(skiGeometry(sk), skiMat); m.castShadow = true; m.frustumCulled = false; o.add(m) }
    if (!jump) {
      const pm = new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.35, metalness: 0.3 }); this.mats.push(pm)
      for (const o of [this.rig.poleL, this.rig.poleR]) { const m = new THREE.Mesh(poleGeometry(), pm); m.castShadow = true; m.frustumCulled = false; o.add(m); this.poles.push(m) }
    }
    this.scale.setScalar(THREE.MathUtils.clamp(look.height, 0.9, 1.1))
  }
  setLevel(n: number) {
    if (n === this.level) return
    this.level = n
    this.near.visible = n === 0
    this.lods.forEach((m, i) => { m.visible = n === i + 1 })
    const thin = n < 3
    for (const p of this.poles) p.visible = thin
  }
  /** rate: how fast the body follows (1/s). High for cyclic motion, low for transitions. */
  update(p: Pose, dt: number, rate = 18) {
    copyPose(this.target, p)
    if (this.first) { copyPose(this.current, p); this.first = false } else blend(this.current, this.current, this.target, damp(0, 1, rate, dt))
    this.rig.apply(this.current)
  }
  snap() { this.first = true }
  dispose() { for (const m of this.mats) m.dispose(); this.rig.skeleton.dispose() }
}
