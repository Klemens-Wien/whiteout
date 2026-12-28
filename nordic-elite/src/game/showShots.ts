import { Vector3 } from 'three'
import type { VenueScene } from '../render/world/VenueScene.ts'
import type { Shot } from '../render/Stage.ts'
import { raceShot } from './raceShots.ts'

const TOUR_SPEED = 15
const TOUR_START = -20

/** Slow view of the hill, or of the ski stadium when the scene has no hill. */
export function venueShot(venue: VenueScene, time: number): Shot {
  const hill = venue.hills[0], sway = Math.sin(time * 0.05)
  if (hill) {
    const at = hill.position, profile = hill.placed.hill
    return { pos: new Vector3(at.x + 46 + sway * 14, at.y + profile.landY(profile.xU) + 9, at.z + profile.xU + 62), look: new Vector3(at.x - 6, at.y - 14, at.z + 20), fov: 46 }
  }
  const start = venue.geo.courses[0]!.pos(0, 0), side = venue.course?.side ?? 1, swing = 0.5 + sway * 0.35
  return { pos: new Vector3(start.x - 66 + swing * 20, start.h + 17, start.z - side * 34), look: new Vector3(start.x + 6, start.h + 3, start.z + side * 6), fov: 48 }
}

/** Flies once around the race loop and starts again. */
export function tourShot(venue: VenueScene, time: number): Shot {
  const course = venue.geo.courses[0]!, s = TOUR_START + time * TOUR_SPEED, here = course.pos(s, 0), ahead = course.pos(s + 8, 0)
  const shot = { pos: new Vector3(), look: new Vector3(), fov: 48, rate: 0 }, length = Math.hypot(ahead.x - here.x, ahead.z - here.z) || 1
  raceShot('heli', { at: new Vector3(here.x, here.h, here.z), sx: (ahead.x - here.x) / length, sz: (ahead.z - here.z) / length, grade: (ahead.h - here.h) / length, speed: TOUR_SPEED }, shot, 0)
  return shot
}
