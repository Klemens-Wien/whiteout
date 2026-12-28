import { VENUES } from '../src/data/venues.ts'
import { makeRoster } from '../src/data/roster.ts'
import { overall } from '../src/sim/athlete.ts'
import { buildCourse } from '../src/sim/course.ts'
import { gradeAt, idleInput, makeRace, stepRace, RACE_DT } from '../src/sim/race.ts'
import { makeRng } from '../src/sim/rng.ts'
const men = makeRoster(1, 2026).filter((a) => a.gender === 'm' && !a.id.includes('j')).sort((a, b) => overall(b.skills) - overall(a.skills)), me = men[9]!
for (const vi of [0, 3]) for (const mode of ['ai', 'none', 'human', 'perfect'] as const) { const course = buildCourse(VENUES[vi]!.courses[0]!), rng = makeRng(5)
  const field = men.slice(0, 20), race = makeRace({ course, entries: field.map((a, i) => ({ id: a.id, legs: [{ athlete: a, dist: 2500 }], startAt: 0, grid: i, form: 1, wax: 0.96, isPlayer: a === me && mode !== 'ai' })), distance: 2500, mu: 0.026, rho: 1.15, wind: 0, seed: 3, gridCols: 5, reserveScale: 0.54, assist: { corner: 0.55 } }), r = race.racers.find((q) => q.id === me.id)!
  let err = 0, down = false, lead = 0
  while (!race.done && race.t < 900) { const inp = idleInput(); if (mode !== 'ai') { const k = (q: number) => course.at(course.curv, r.dist + q); let m = 0; for (let q = 4; q < 40; q += 6) if (Math.abs(k(q)) > Math.abs(m)) m = k(q); const want = Math.abs(m) > 0.012 ? -Math.sign(m) * 2 : 0; inp.steer = Math.max(-1, Math.min(1, (want - r.d) * 0.9 - r.vd * 0.4)); inp.brake = r.v > Math.sqrt(5.6 / Math.max(0.002, Math.abs(m))) * 1.1 && r.v > 7
      const g = gradeAt(race, r.dist + 4), tk = (g < -0.028 && r.v > 6.5) || (r.v > 9.6 && g < 0.01), left = r.body.reserve / r.body.reserveMax; inp.tuck = tk && !inp.brake; inp.pace = [0.28, 0.56, 0.78, 1][2500 - r.dist < 250 && left > 0.1 ? 3 : left > 0.55 ? 2 : left > 0.2 ? 1 : 0]!
      if (mode !== 'none' && !tk) { const x = r.phase + err; const on = x > 0.985 || x < 0.02; if (on && !down) inp.push = true; if (down && !on) err = mode === 'human' ? rng.gauss(0, 0.075) * r.cadence : 0; down = on } }
    stepRace(race, mode === 'ai' ? {} : { [me.id]: inp }, RACE_DT); if (r.finished && !lead) { lead = 1 } if (r.finished && race.racers.filter((q) => q.finished).length > 15) break }
  const f = race.racers.filter((q) => q.finished).map((q) => q.finishTime).sort((a, b) => a - b); console.log(VENUES[vi]!.id, mode.padEnd(8), 'time', r.time.toFixed(1), 'rank', f.indexOf(r.finishTime) + 1, 'best', f[0]!.toFixed(1), 'median', f[8]!.toFixed(1), 'rhythm', r.rhythm.toFixed(2)) }
