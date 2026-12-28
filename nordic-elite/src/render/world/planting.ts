import { makeRng } from '../../sim/rng.ts'
import { smoothstep } from '../../sim/math.ts'
import type { VenueGeo } from './geo.ts'
import { laneDistance, liftLanes } from './hill/lanes.ts'
import type { Ground } from './terrain.ts'
import { PLANTS, pick, woodsOf } from './plants.ts'

export interface Planting { pos: number[]; look: number[]; kind: number[]; yaw: number[]; rocks: number[] }
const REACH = 900, SPACING = 6.2, NEAR = 60
type Rng = ReturnType<typeof makeRng>

/** Decides what grows where. Trees stand in groups of different age, bushes and grass fill the edge of the trail. */
export function plant(geo: VenueGeo, amount: number, ground: Ground): Planting {
  const out: Planting = { pos: [], look: [], kind: [], yaw: [], rocks: [] }, woods = woodsOf(geo.venue.look), r = makeRng(77), real = geo.bearing !== null, b = geo.bounds, ox = real ? (b.x1 + b.x2) / 2 : 0, oz = real ? (b.z1 + b.z2) / 2 : 0
  const put = (kind: number, x: number, z: number, size: number, clear: number) => {
    const [, H, V] = PLANTS[kind]!; out.pos.push(x, ground(x, z) - 0.02 * H * size, z, size); out.look.push(kind + 0.5 + 0.49 * (1 - smoothstep(8, 95, clear)), V, r.chance(0.5) ? 1 : -1, -0.02 * H); out.kind.push(kind); out.yaw.push(r.range(0, 6.28))
  }
  const lanes = liftLanes(geo), free = (x: number, z: number) => Math.min(geo.clear(x, z), laneDistance(lanes, x, z))
  const near = (x: number, z: number, gap: number) => { const c = free(x, z); return c < gap ? 0 : c }
  const group = (x: number, z: number) => {
    for (let k = Math.floor(r.range(0, 2.6) * amount); k > 0; k--) { const a = r.range(0, 6.28), d = r.range(1.6, 4.4), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, c = near(px, pz, 3.4); if (c) put(pick(r.chance(0.55) ? woods.young : woods.low, r.next()), px, pz, r.range(0.6, 1.25), c) }
  }
  for (let z = -REACH; z < REACH; z += SPACING) for (let x = -REACH; x < REACH; x += SPACING) {
    const q = r.next(), px = ox + x + r.next() * SPACING, pz = oz + z + r.next() * SPACING
    if (Math.hypot(px - ox, pz - oz) > REACH || q > 0.98) continue
    const cl = free(px, pz); if (cl < 3.4) continue
    const keep = (cl < NEAR ? 0.9 : cl < 150 ? 0.52 : 0.25) * amount; if (q > keep) continue
    const h = geo.height(px, pz); if (geo.lakeY !== null && h < geo.lakeY + 0.8) continue
    const slope = Math.abs(geo.height(px + 2, pz) - h) + Math.abs(geo.height(px, pz + 2) - h), dense = geo.trees(px, pz, h)
    if (q > keep * dense) { if (cl < NEAR && slope < 3.4) meadow(q / Math.max(keep, 0.01), px, pz, cl); continue }
    if (slope > 3.2) continue
    const birch = r.next() < geo.venue.look.birch, edge = cl < 9, kind = birch ? r.int(8, 9) : edge && r.chance(0.35) ? pick(woods.young, r.next()) : pick(woods.trees, r.next())
    put(kind, px, pz, r.range(0.66, 1.16) * (edge ? 0.82 : 1), cl); if (cl < NEAR) group(px, pz)
  }
  function meadow(q: number, x: number, z: number, cl: number) {
    if (q < 0.90 - 0.10 * amount) return
    if (r.chance(0.16) && cl > 5) { out.rocks.push(x, ground(x, z), z, r.range(0.35, 1.5)); return }
    put(pick(woods.low, r.next()), x, z, r.range(0.6, 1.2), cl)
  }
  edges(geo, r, amount, (kind, x, z, size) => { const c = near(x, z, 3.2); if (c) put(kind, x, z, size, c) }, (x, z, s) => { if (near(x, z, 4)) out.rocks.push(x, ground(x, z), z, s) })
  return out
}
/** Twigs, grass and stones that stick out of the snow beside the trail, in patches. */
function edges(geo: VenueGeo, r: Rng, amount: number, put: (kind: number, x: number, z: number, size: number) => void, rock: (x: number, z: number, s: number) => void) {
  const woods = woodsOf(geo.venue.look)
  for (const c of geo.courses) for (let s = 0; s < c.length; s += 1.6 / Math.max(0.3, amount)) {
    if (Math.sin(s * 0.043) + Math.sin(s * 0.117 + 1) < r.range(-0.6, 1.8)) continue
    const p = c.pos(s, (r.chance(0.5) ? 1 : -1) * (c.spec.width / 2 + 3.6 + r.next() ** 1.7 * 15))
    if (r.chance(0.06)) rock(p.x, p.z, r.range(0.3, 1.1)); else put(pick(woods.low, r.next()), p.x, p.z, r.range(0.5, 1.15))
  }
}
