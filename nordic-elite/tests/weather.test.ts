import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { venueById } from '../src/data/venues.ts'
import { queueUp, type Waiting } from '../src/game/startQueue.ts'
import { TrackCameras } from '../src/game/trackCameras.ts'
import type { VenueGeo } from '../src/render/world/geo.ts'
import { plant } from '../src/render/world/planting.ts'
import { followClock, setWind, stepWind, windAt } from '../src/render/world/windField.ts'
import { buildCourse } from '../src/sim/course.ts'
import { makeRace, stepRace, type Race, type Racer } from '../src/sim/race.ts'
import { raceAir, snowFriction, tailWind, withWeather, type Conditions } from '../src/sim/wind.ts'
import { MEN } from './helpers.ts'

const course = buildCourse(venueById('adlerjoch').courses[0]!)
const calm: Conditions = { weather: 'bright', tempC: -5, altitude: 700, wind: { mean: 0.4, gust: 0.4, cross: 0.5 }, snow: 'packed', hour: 12 }
const race = (n: number, weather: Conditions['weather']): Race => makeRace({
  course, distance: 2500, mu: snowFriction(withWeather(calm, weather)), rho: 1.2, wind: 0, air: raceAir(withWeather(calm, weather)), seed: 5, gridCols: 4, reserveScale: 0.6, assist: { corner: 1 },
  entries: MEN.slice(0, n).map((a, i) => ({ id: a.id, legs: [{ athlete: a, dist: 2500 }], startAt: 0, grid: i, form: 1, wax: 1 })),
})
const run = (r: Race) => { for (let i = 0; i < 20000 && !r.done; i++) stepRace(r, {}, 0.1); return r }

describe('weather', () => {
  it('lets a skier feel the gust that bends the trees', () => {
    const a = raceAir(withWeather(calm, 'wind')), seen = new THREE.Vector3(); setWind(a.x, a.z, a.gust); followClock(130); for (let i = 0; i < 200; i++) stepWind(0.05, i * 0.05); followClock(200); stepWind(0, 0)
    for (let i = 0; i < 40; i++) {
      const at = { x: i * 13.7 - 200, z: i * -9.1 + 90, heading: i * 0.4 }, felt = tailWind(a, at, 200); windAt(at.x, at.z, seen)
      expect(seen.x * Math.sin(at.heading) + seen.z * Math.cos(at.heading)).toBeCloseTo(felt, 1)
    }
  })
  it('makes a snowstorm slower than a bright day', () => expect(run(race(1, 'storm')).order[0]!.time).toBeGreaterThan(run(race(1, 'bright')).order[0]!.time * 1.03))
  it('brings more wind on a windy day and fresh snow when it snows', () => {
    const w = withWeather(calm, 'wind').wind; expect(Math.hypot(w.mean, w.cross)).toBeGreaterThan(2 * Math.hypot(calm.wind.mean, calm.wind.cross)); expect(withWeather(calm, 'storm').snow).toBe('fresh')
  })
})

describe('pursuit start', () => {
  const field = (gap: number): Waiting[] => Array.from({ length: 24 }, (_, i) => ({ r: { index: i, d: [0, 2.9, -2.9][i % 3], started: false, spec: { startAt: i * gap } } as unknown as Racer, wait: { s: 0, d: 0 } }))
  const nearest = (all: Waiting[]) => Math.min(...all.flatMap((a, i) => all.slice(i + 1).map((b) => Math.hypot(a.wait.s - b.wait.s, a.r.d + a.wait.d - b.r.d - b.wait.d))))
  it('keeps everybody who waits apart', () => { const all = field(4); queueUp(all, 4, 0); expect(nearest(all)).toBeGreaterThan(1.2) })
  it('never sends anybody to the other side of the track and leads everybody to the line', () => {
    const all = field(4), side = (a: Waiting) => Math.sign(a.r.d + a.wait.d); queueUp(all, 4, 0); const first = all.map(side)
    for (let t = 0; t < 40; t += 0.1) { for (const a of all) a.r.started = t >= a.r.spec.startAt; queueUp(all, 4, 0.1); all.forEach((a, i) => { if (a.wait.s < -2.5) expect(side(a)).toBe(first[i]) }) }
    expect(Math.abs(all[2]!.wait.s) + Math.abs(all[2]!.wait.d)).toBeLessThan(0.05)
  })
  it('leaves a mass start alone', () => { const all = field(0); queueUp(all, 4, 0); expect(all.every((a) => a.wait.s === 0 && a.wait.d === 0)).toBe(true) })
})

it('television cameras stand above the snow, stay close and move without jerks between cuts', () => {
  const tv = new TrackCameras(course, () => -50), shot = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 0, rate: 0 }, last = new THREE.Vector3(); let cuts = 0
  for (let k = 0; k < 1200; k++) {
    const dist = 60 + k * 0.35, p = course.pos(dist, 0), q = course.pos(dist + 1, 0), at = new THREE.Vector3(p.x, p.h + 1, p.z)
    last.copy(shot.pos); tv.film(dist, { at, sx: q.x - p.x, sz: q.z - p.z, grade: q.h - p.h, speed: 7 }, shot, k * 0.05)
    expect(shot.pos.distanceTo(at)).toBeLessThan(75); expect(shot.pos.y).toBeGreaterThan(course.pos(dist, 0).h - 12); expect(shot.fov).toBeGreaterThan(10)
    if (shot.rate === 0) cuts++; else expect(shot.pos.distanceTo(last)).toBeLessThan(1.6)
  }
  expect(cuts).toBeGreaterThan(4); expect(cuts).toBeLessThan(12)
})

it('forests grow in stands: neighbours are of similar height, distant groups differ', () => {
  const geo = { venue: venueById('adlerjoch'), bounds: { x1: -60, x2: 60, z1: -50, z2: 50 }, bearing: 0, courses: [], hills: [], lakeY: null, height: () => 0, clear: () => 200, trees: () => 1 } as unknown as VenueGeo
  const { pos, kind } = plant(geo, 1, () => 0), trees = kind.map((k, i) => ({ k, x: pos[i * 4]!, z: pos[i * 4 + 2]!, size: pos[i * 4 + 3]! })), mean = (x: number, z: number) => { const l = trees.filter((t) => Math.hypot(t.x - x, t.z - z) < 26); return l.reduce((s, t) => s + t.size, 0) / Math.max(1, l.length) }
  const stands = Array.from({ length: 60 }, (_, i) => mean(((i * 211) % 1100) - 550, ((i * 367) % 1100) - 550)); expect(trees.length).toBeGreaterThan(3000); expect(Math.max(...stands) - Math.min(...stands)).toBeGreaterThan(0.3)
})
