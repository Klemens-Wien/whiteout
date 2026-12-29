import * as THREE from 'three'
import { director } from '../game/director.ts'
import type { Conditions } from '../sim/wind.ts'
import { clamp, lerp } from '../sim/math.ts'
import { windAt } from '../render/world/windField.ts'
import type { Air } from './weatherSound.ts'
import type { RoomKind } from './room.ts'

export interface Ear { room: RoomKind; echo: number; pan: number; /** How many people stand close, 0..1. */ near: number; crowdHz: number; snowHz: number; air: Air }
/** Top note of a ski on each surface: ice sings, powder whispers. */
const EDGE: Record<Conditions['snow'], number> = { cold: 11000, packed: 7000, fresh: 2600, wet: 1900 }
const side = new THREE.Vector3(), wind = new THREE.Vector3()

/** What the camera would hear: place, distance to the stands, weather and the skier in the picture. */
export function listen(level: number): Ear | null {
  const st = director.stage, v = st?.venue; if (!st || !v) return null
  const cam = st.camera, p = cam.position, { jump, race } = director, c = v.conditions, falling = v.atm.snowfall, night = c.hour >= 18 || c.weather === 'night'
  side.setFromMatrixColumn(cam.matrixWorld, 0); const { pan, near } = v.people.heard(p, side), speed = windAt(p.x, p.z, wind).length()
  const high = jump && p.y > 25 ? clamp(p.y / 70, 0, 1) : 0, r = race?.target, scrape = r && race.hud.stage === 'run' && r.started && !r.finished ? clamp(r.skid * 1.4 + (r.tech === 'brake' ? 0.6 : 0), 0, 1) * clamp(r.v / 7, 0, 1) : 0
  return {
    room: jump ? 'hill' : near > 0.3 ? 'stadium' : race ? 'forest' : 'open', echo: (night ? 1.35 : 1) * lerp(1, 0.4, clamp(falling, 0, 1)) * (c.tempC < -10 ? 1.1 : 1), pan, near, crowdHz: lerp(2200, 16000, near) * lerp(1, 0.45, clamp(falling, 0, 1)), snowHz: EDGE[c.snow],
    air: { wind: speed * (1 + 0.5 * high), trees: clamp(1 - near * 0.8 - high * 0.4, 0.1, 1), flags: near, snowfall: falling, scrape, level },
  }
}

/** Skiers near the camera whose push has just begun: how loud and from which side. */
export function passing(seen: Map<string, number>): { pan: number; vol: number }[] {
  const race = director.race, st = director.stage, out: { pan: number; vol: number }[] = []; if (!race || !st || race.paused || race.hud.stage !== 'run') return out
  const p = st.camera.position; side.setFromMatrixColumn(st.camera.matrixWorld, 0)
  for (const a of race.actors) {
    const last = seen.get(a.r.id) ?? 0; seen.set(a.r.id, a.r.phase); if (a.r === race.target || !a.r.started || a.r.finished || a.r.phase >= last - 0.5 || a.r.tech === 'tuck') continue
    const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz); if (d < 22) out.push({ pan: (dx * side.x + dz * side.z) / Math.max(1, d), vol: 0.32 / (1 + d * d * 0.03) })
  }
  return out.slice(0, 3)
}
