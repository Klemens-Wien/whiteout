import { Vector3 } from 'three'
import type { AthleteModel } from '../render/athlete/AthleteModel.ts'
import type { Shot } from '../render/Stage.ts'

export type GearPart = 'face' | 'helmet' | 'goggles' | 'suit' | 'gloves' | 'poles' | 'boots' | 'skis'
interface Close { bone: 'head' | 'spine2' | 'handR' | 'foreR' | 'footR' | 'hips'; /** From the bone to the middle of the picture, in the athlete frame. */ to: [number, number, number]; /** Camera seen from there: left, up, ahead. */ eye: [number, number, number]; fov: number }
const CLOSE: Record<GearPart, Close> = {
  face: { bone: 'head', to: [0, 0.09, 0], eye: [0.22, 0.02, 1.25], fov: 30 },
  helmet: { bone: 'head', to: [0, 0.12, -0.02], eye: [0.75, 0.12, 0.95], fov: 26 },
  goggles: { bone: 'head', to: [0, 0.09, 0.04], eye: [0.16, 0.01, 0.95], fov: 24 },
  suit: { bone: 'spine2', to: [0, 0, 0], eye: [0.45, 0.1, 2.5], fov: 34 },
  gloves: { bone: 'handR', to: [0, -0.03, 0.02], eye: [-0.5, 0.15, 0.95], fov: 26 },
  poles: { bone: 'foreR', to: [0, -0.25, 0.1], eye: [-0.9, 0.2, 2.2], fov: 36 },
  boots: { bone: 'footR', to: [0.1, 0.05, 0.04], eye: [-0.75, 0.42, 1.25], fov: 28 },
  skis: { bone: 'hips', to: [0.45, 0.35, 0.1], eye: [0.55, 0.15, 3.3], fov: 40 },
}
export interface Frame { aspect: number; /** Horizontal place of the subject, -1 left .. 1 right. */ side: number; /** The same on upright screens. */ tallSide: number; heading: number }
const UP = new Vector3(0, 1, 0)
/** The stage opens the field of view on upright screens by about this factor (measured at 390 x 844). */
const TALL_WIDENS = 1.55
/** Upright phones carry their panel below, wide screens beside the subject. Shifts the aim so that the subject stays clear of it. */
export function besidePanel(shot: Shot, { aspect, side, tallSide }: Frame): Shot {
  const reach = Math.tan((shot.fov * Math.PI) / 360) * shot.pos.distanceTo(shot.look)
  const tall = aspect < 0.9, across = new Vector3().subVectors(shot.look, shot.pos).cross(UP).normalize().multiplyScalar(-(tall ? tallSide * TALL_WIDENS : side) * reach * Math.min(2.2, aspect))
  if (tall) { shot.look.y -= reach * 0.8; shot.pos.y -= reach * 0.1 }
  shot.look.add(across); shot.pos.addScaledVector(across, 0.4); return shot
}
/** Close view of one piece of equipment. Follows the bone, so the athlete can turn under the camera. */
export function gearShot(model: AthleteModel, part: GearPart, frame: Frame): Shot {
  const { bone, to, eye, fov } = CLOSE[part], turned = frame.heading + model.rotation.y
  const look = model.rig.bones[bone].getWorldPosition(new Vector3()).add(new Vector3(...to).applyAxisAngle(UP, turned))
  return besidePanel({ look, pos: look.clone().add(new Vector3(...eye).applyAxisAngle(UP, frame.heading)), fov, blur: 0.5 }, frame)
}
