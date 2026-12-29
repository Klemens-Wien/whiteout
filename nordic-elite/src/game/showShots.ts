import { Vector3 } from 'three'
import type { VenueScene } from '../render/world/VenueScene.ts'
import type { Shot } from '../render/Stage.ts'
import { besidePanel } from './gearShots.ts'
import { raceShot } from './raceShots.ts'

const TOUR_SPEED = 15
const TOUR_START = -20
/** Metres over the out-run: clear of grandstands, flags and the finish arch. */
const ABOVE_STANDS = 20

/** Slow view of the hill, or of the ski stadium when the scene has no hill. */
export function venueShot(venue: VenueScene, time: number): Shot {
  const hill = venue.hills[0], sway = Math.sin(time * 0.05)
  if (hill) {
    const at = hill.position, profile = hill.placed.hill
    const size = profile.xU, valley = at.y + profile.landY(size), away = -hill.side
    return { pos: new Vector3(at.x + away * (24 + size * 0.12 + sway * 14), valley + ABOVE_STANDS + size * 0.1, at.z + size * 1.34 + 34), look: new Vector3(at.x, at.y + profile.landY(size * 0.42), at.z + size * 0.42), fov: 44 }
  }
  const start = venue.geo.courses[0]!.pos(0, 0), side = venue.course?.side ?? 1, swing = 0.5 + sway * 0.35
  return { pos: new Vector3(start.x - 66 + swing * 20, start.h + 17, start.z - side * 34), look: new Vector3(start.x + 6, start.h + 3, start.z + side * 6), fov: 48 }
}

export interface PodiumShot { x: number; eye: number; aim: number; distance: number; turn: number; fov: number }
const FACE = 1.52
/** Medal ceremony: wide view, then each of the three from bronze to gold, then a slow wide view again. */
export function podiumShot(time: number, places: { x: number; height: number }[]): PodiumShot {
  const wide: PodiumShot = { x: 0, eye: 1.75, aim: 1.35, distance: 7.6, turn: 0.12 + Math.sin(time * 0.11) * 0.18, fov: 36 }, order = [2, 1, 0], step = Math.floor((time - 5) / 3.4)
  if (time < 5 || step >= order.length) return wide
  const { x, height } = places[order[step]!]!, within = (time - 5) / 3.4 - step
  return { x, eye: height + FACE - 0.12, aim: height + FACE - 0.08, distance: 2.9 - within * 0.35, turn: (step % 2 ? -0.32 : 0.32) - within * 0.1, fov: 27 }
}

/** Flies once around the race loop and starts again. */
export function tourShot(venue: VenueScene, time: number): Shot {
  const course = venue.geo.courses[0]!, s = TOUR_START + time * TOUR_SPEED, here = course.pos(s, 0), ahead = course.pos(s + 8, 0)
  const shot = { pos: new Vector3(), look: new Vector3(), fov: 48, rate: 0 }, length = Math.hypot(ahead.x - here.x, ahead.z - here.z) || 1
  raceShot('heli', { at: new Vector3(here.x, here.h, here.z), sx: (ahead.x - here.x) / length, sz: (ahead.z - here.z) / length, grade: (ahead.h - here.h) / length, speed: TOUR_SPEED }, shot, 0)
  return shot
}

export type ArenaView = 'back' | 'front'
/** Metres behind the end of the landing hill where the athlete stands. */
const OUT = 30
/** Spot in the middle of the out-run. `heading` points away from the hill. */
export function arenaPlace(venue: VenueScene) {
  const hill = venue.hills[0]
  if (!hill) { const p = venue.geo.courses[0]!.pos(-16, 0); return { at: new Vector3(p.x, p.h + 0.02, p.z), heading: p.heading, slope: 0 } }
  hill.updateMatrixWorld(); const profile = hill.placed.hill, z = profile.xU + OUT
  return { at: hill.localToWorld(new Vector3(0, profile.landY(z), z)), heading: hill.rotation.y, slope: profile.landAngle(z) }
}
interface ArenaCamera { pos: [number, number, number]; look: [number, number, number]; fov: number }
/** Measured from the athlete's feet: left, up, away from the hill. */
const ARENA: Record<ArenaView, { wide: ArenaCamera; tall: ArenaCamera }> = {
  back: { wide: { pos: [-0.2, 1.1, 3.2], look: [-0.8, 2.3, -3], fov: 46 }, tall: { pos: [0.1, 1.3, 4.9], look: [0, 0.15, -3], fov: 58 } },
  front: { wide: { pos: [1.1, 0.8, 3.5], look: [0.1, 1.28, 0], fov: 38 }, tall: { pos: [0.5, 0.9, 3.7], look: [0.1, 1.0, 0], fov: 46 } },
}
/** Slow drift around the athlete, never more than a few hand widths. */
export function arenaShot(venue: VenueScene, o: { time: number; view: ArenaView; aspect: number; side: number; tallSide: number }): Shot {
  const { at, heading } = arenaPlace(venue), camera = ARENA[o.view][o.aspect < 0.9 ? 'tall' : 'wide'], drift = Math.sin(o.time * 0.13), rise = Math.sin(o.time * 0.09)
  const place = ([x, y, z]: [number, number, number]) => new Vector3(x, y, z).applyAxisAngle(new Vector3(0, 1, 0), heading).add(at)
  const shot = { pos: place([camera.pos[0] + drift * 0.28, camera.pos[1] + rise * 0.07, camera.pos[2]]), look: place(camera.look), fov: camera.fov, blur: 0.8 }
  return o.view === 'front' ? besidePanel(shot, { ...o, heading }) : shot
}
