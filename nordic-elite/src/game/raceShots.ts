import type { Vector3 } from 'three'

export type RaceCam = 'chase' | 'close' | 'side' | 'front' | 'heli' | 'tv'
export interface Shot { pos: Vector3; look: Vector3; fov: number; rate: number }
/** Position of the athlete, direction of travel (sx, sz), gradient and speed. */
export interface RaceView { at: Vector3; sx: number; sz: number; grade: number; speed: number }

/** Places a running camera. Offsets are metres along and beside the direction of travel. */
export function raceShot(mode: RaceCam, view: RaceView, shot: Shot, zoom: number) {
  const { at, sx, sz, grade, speed } = view
  const from = (ahead: number, right: number, up: number) => shot.pos.set(at.x + sx * ahead - sz * right, at.y + up + grade * ahead * 0.9, at.z + sz * ahead + sx * right)
  const towards = (ahead: number, up: number) => shot.look.set(at.x + sx * ahead, at.y + up + grade * ahead * 0.8, at.z + sz * ahead)
  if (mode === 'heli') { from(-15, 0, 11); towards(7, 0); shot.fov = 46; shot.rate = 5; return }
  if (mode === 'side') { from(1.5, 7, 1.3); towards(1.8, 0.3); shot.fov = 46; shot.rate = 9; return }
  if (mode === 'front') { from(7.5, 1.2, 1); towards(0, 0.35); shot.fov = 42; shot.rate = 10; return }
  const close = mode === 'close', back = close ? 3.3 : 4.9 + speed * 0.045
  from(-back, 0, (close ? 1.05 : 1.75) + (grade < -0.05 ? 0.35 : 0)); towards(6, 0.42)
  shot.fov = 56 + zoom * 9; shot.rate = 11
}
