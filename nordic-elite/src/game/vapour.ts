import { Vector3 } from 'three'
import type { AthleteModel } from '../render/athlete/AthleteModel.ts'
import type { VenueScene } from '../render/world/VenueScene.ts'

const WARMEST = 3, OUT_SHARE = 0.32, PUFFS_PER_SECOND = 26
const mouth = new Vector3()

export interface Breathing { cycle: number; heading: number; speed: number }
/** Breath in cold air. `cycle` counts breaths; the first third of each one flows out. */
export function exhale(venue: VenueScene, model: AthleteModel, how: Breathing, dt: number) {
  if (venue.conditions.tempC > WARMEST || how.cycle % 1 > OUT_SHARE || Math.random() > dt * PUFFS_PER_SECOND) return
  const sx = Math.sin(how.heading), sz = Math.cos(how.heading), carried = how.speed * 0.75 + 0.9
  model.updateWorldMatrix(true, false); model.localToWorld(model.rig.headPosition(mouth))
  venue.breath.emit(mouth.x + sx * 0.15, mouth.y + 0.06, mouth.z + sz * 0.15, sx * carried, 0.05, sz * carried, 0.3, 1, 0.2)
}
