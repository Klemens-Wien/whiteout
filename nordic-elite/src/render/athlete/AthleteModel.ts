import * as THREE from 'three'
import type { Gender, Look } from '../../sim/athlete.ts'
import { damp } from '../../sim/math.ts'
import { athleteAssets } from './assets.ts'
import { EYE_COLORS, HAIR_COLORS, SKIN_TONES, bibMaterial, bibTexture, gearMaterial, headMaterial, palette, poleGeometry, skiGeometry, suitMaterial, type BibStyle, type Kit } from './materials.ts'
import { ON_FOOT, skiPair, type Carry } from './carry.ts'
import { chinStrap } from './chinStrap.ts'
import { SKI_STYLES, skiTexture } from './prints.ts'
import { farGeometry, shadowBody } from './far.ts'
import { blend, copyPose, pose, type Pose } from './pose.ts'
import { Rig } from './Rig.ts'
import { Airflow } from './airflow.ts'
import { Face, type Mood } from './face.ts'

export type Outfit = 'jump' | 'xc' | 'podium'
export interface AthleteOptions { gender: Gender; outfit: Outfit; kit: Kit; look: Look; bib?: number | string; bibStyle?: BibStyle; hair?: number; ski?: number; hat?: boolean; /** Without glasses, for pictures. */ bare?: boolean; /** On foot, skis in the hand. */ carry?: Carry }

const HAIRCUTS: Record<Gender, string[]> = { m: ['crop', 'part', 'short', 'back', 'fringe', 'curl', 'crop'], w: ['tail', 'braid', 'bun', 'tail'] }
const BEARDS = [0.12, 0, 0.45, 0.2, 0, 0.85, 0.3]
/** Ground colour, ink and maker of the skis this athlete uses. */
export const skiStyle = ({ look, ski }: Pick<AthleteOptions, 'look' | 'ski'>) => SKI_STYLES[(ski ?? look.face * 3 + look.hair + look.hairColor) % SKI_STYLES.length]!
/** Room for skis, poles and raised arms in every pose. */
const REACH = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0.1), 2.9), SHADOW_INSET = 0.007
/** Every face blends two of eight head shapes, picked from the look of the athlete. */
function features(look: Look): [number, number][] {
  const east = look.skin % 6 === 3 && look.hairColor % 7 === 4, own = (look.face + (look.hair % 2) * 5) % 8, second = (look.face * 3 + look.hair + look.hairColor * 2 + 1) % 8
  if (east) return own === 3 ? [[3, 1]] : [[3, 0.85], [own, 0.4]]
  const a = own === 3 ? 6 : own, b = second === 3 || second === a ? (a + 2) % 8 : second
  return [[a, 0.85], [b === 3 ? 7 : b, b === 3 && a === 7 ? 0.85 : 0.45]]
}
/** How far the jump suit hangs off the body, 1 = as built (men 5 cm from the cloth simulation, women 1.6 cm). The rules allow only a few centimetres. */
const JUMP_CUT = { m: 0.42, w: 1 }
/** Skinned athlete with three detail levels. Near, a light body stands in for the shadow; further away skis and poles are part of the mesh. `update` eases the skeleton towards the requested pose. */
export class AthleteModel extends THREE.Group {
  rig: Rig
  current: Pose = pose({})
  private target: Pose = pose({})
  private near = new THREE.Group()
  private lods: THREE.SkinnedMesh[] = []
  private gear: THREE.Object3D[] = []
  private mats: THREE.Material[] = []
  private first = true
  private air = new Airflow()
  private face: Face
  level = 0
  readonly opts: AthleteOptions
  constructor(opts: AthleteOptions) {
    super()
    this.opts = opts
    const a = athleteAssets()
    if (!a) throw new Error('athlete assets not loaded')
    this.rig = new Rig(opts.gender)
    this.add(this.rig.root)
    const { u: air } = this.air, { kit, look, gender } = opts, G = a.meshes[gender], jump = opts.outfit === 'jump'
    const skin = SKIN_TONES[look.skin % SKIN_TONES.length]!, pal = palette(kit, skin, HAIR_COLORS[look.hairColor % HAIR_COLORS.length]!, EYE_COLORS[(look.face + look.hairColor) % EYE_COLORS.length]!, kit.primary)
    const kind = jump ? 'jump' : 'xc', style = skiStyle(opts), [base, ink] = style
    pal.push([base, 0.32, 0.05], [ink, 0.32, 0.05], ['#23262b', 0.35, 0.3])
    const print = bibTexture(opts.bib ?? 1, opts.bibStyle), gear = gearMaterial(pal, { bib: opts.bib === undefined ? undefined : print, kit, gender, air, bare: opts.outfit === 'podium' || !!opts.bare, xc: !jump, band: opts.outfit === 'xc' && !(opts.hat ?? (look.hair % 3 === 2 && gender === 'm')) }), suit = suitMaterial(a, { kit, gender, disc: kind, skin, air, bib: opts.bib !== undefined }), gaze = { value: new THREE.Vector2() }, head = headMaterial(a, pal, { beard: gender === 'm' ? BEARDS[(look.face + look.hair * 2) % BEARDS.length]! : 0, brow: gender === 'm' ? 0 : 0.42, gaze })
    const bib = bibMaterial(a, print, air)
    this.mats.push(gear, suit, head, bib)
    const add = (geo: THREE.BufferGeometry | undefined, mat: THREE.Material, parent: THREE.Object3D) => {
      if (!geo) return null
      const m = new THREE.SkinnedMesh(geo, mat); m.receiveShadow = true
      return join(m, parent)
    }
    const join = (m: THREE.SkinnedMesh, parent: THREE.Object3D) => { m.bind(this.rig.skeleton, new THREE.Matrix4()); m.boundingSphere = REACH.clone(); parent.add(m); return m }
    const h = add(G.head, head, this.near)!
    for (const [face, weight] of features(look)) h.morphTargetInfluences![h.morphTargetDictionary![`face${face + 1}`]!] = weight
    this.face = new Face(h, gaze)
    const s = add(G.suit, suit, this.near)!
    s.morphTargetInfluences![s.morphTargetDictionary!.loose!] = jump ? JUMP_CUT[gender] : 0.12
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
    for (const n of [1, 2]) { const m = add(farGeometry(G[`lod${n}_${kind}`]!, kind), gear, this)!; m.castShadow = true; m.visible = false; this.lods.push(m) }
    join(shadowBody(farGeometry(G[`lod1_${kind}`]!, kind, SHADOW_INSET)), this.near)
    const skiMat = new THREE.MeshStandardMaterial({ map: skiTexture(style, !jump), roughness: 0.32, metalness: 0.05 }), poleMat = new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.35, metalness: 0.3 }), { skiL, skiR, poleL, poleR } = this.rig
    this.mats.push(skiMat, poleMat)
    const carry = (o: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material) => { const m = new THREE.Mesh(geo, mat); o.add(m); this.gear.push(m) }
    for (const o of [skiL, skiR]) carry(o, skiGeometry(kind), skiMat)
    if (jump) carry(this.rig.bones.head, chinStrap(), poleMat)
    if (!jump) for (const o of [poleL, poleR]) carry(o, poleGeometry(), poleMat)
    if (opts.carry) {
      skiL.visible = skiR.visible = poleL.visible = poleR.visible = false
      const pair = skiPair(skiGeometry(kind), skiMat, opts.carry); this.rig.root.add(pair); this.gear.push(pair); this.rig.root.position.y = -ON_FOOT
    }
    this.scale.setScalar(THREE.MathUtils.clamp(look.height, 0.9, 1.1))
  }
  setLevel(n: number) {
    if (n === this.level) return
    this.level = n
    this.near.visible = n === 0
    this.lods.forEach((m, i) => { m.visible = n === i + 1 })
    for (const m of this.gear) m.visible = n === 0
  }
  /** rate: how fast the body follows (1/s). High for cyclic motion, low for transitions. */
  update(p: Pose, dt: number, rate = 18) {
    copyPose(this.target, p)
    if (this.first) { copyPose(this.current, p); this.first = false } else blend(this.current, this.current, this.target, damp(0, 1, rate, dt))
    this.rig.apply(this.current)
    if (this.level === 0) { this.air.update(this, dt); this.face.update(dt, this.rig.bones.head) }
    for (const o of [this.rig.skiL, this.rig.skiR, this.rig.poleL, this.rig.poleR]) o.scale.setScalar(o.visible ? 1 : 1e-5)
  }
  /** Expression, and a place in the world that the eyes hold on to. */
  feel(mood: Mood, watch: THREE.Vector3 | null = null) { this.face.mood = mood; this.face.target = watch }
  /** The pose as it is drawn right now. */
  get shown(): Pose { return this.current }
  snap() { this.first = true }
  dispose() { for (const m of this.mats) m.dispose(); this.rig.skeleton.dispose() }
}
