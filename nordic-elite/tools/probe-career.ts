import { advanceWeek, backgroundEvents, bookEvent, newCareer, nextEvent, shapeOf, simulateEvent, age, myCupRank, type AreaId } from '../src/sim/career.ts'
import { eventCompetition } from '../src/sim/season.ts'
import { overall } from '../src/sim/athlete.ts'
let c = newCareer({ first: 'A', last: 'B', nation: 'AUT', gender: 'm', look: { face: 0, skin: 0, hair: 0, hairColor: 0, build: 0.3, height: 1 }, club: 'X', bib: 7, helmet: 0, focus: 'even', length: 'short' }, 42)
const plans: [AreaId, AreaId, AreaId][] = [['tech', 'endurance', 'regen'], ['takeoff', 'sprint', 'regen'], ['flight', 'strength', 'regen'], ['landing', 'endurance', 'regen']], t0 = performance.now(), S = Number(process.argv[2] ?? 6)
for (let y = 0; y < S; y++) { const ranks: number[] = [], year = c.year; let rank: number | null = null
  while (c.year === year) { c.plan = c.fatigue > 45 ? ['regen', 'regen', 'tech'] : plans[c.week % 4]!; const e = nextEvent(c)
    if (e && e.week === c.week) { const comp = eventCompetition(e, { year: c.year, roster: c.roster, gender: 'm', player: c.athlete, length: 'short', shape: { me: shapeOf(c) }, ranking: c.cups[e.cup] }); comp.simulateAll(); c = bookEvent(c, e, comp); ranks.push(comp.final.find((s) => s.entry.isPlayer)!.rank) }
    for (const b of backgroundEvents(c)) c = bookEvent(c, b, simulateEvent(c, b)); rank = myCupRank(c); c = advanceWeek(c).career }
  const h = c.history.at(-1)!; console.log(year, 'age', age(c) - 1, h.tier, 'cup rank', h.rank, 'ov', h.ov, 'form', Math.round(c.form), 'ranks', ranks.join(' '), '->', c.tier, 'xp', c.xp, `${Math.round(performance.now() - t0)} ms`, rank) }
console.log('best field', c.roster.filter((a) => a.gender === 'm').map((a) => overall(a.skills)).sort((a, b) => b - a).slice(0, 12).join(' '), 'save KB', Math.round(JSON.stringify(c).length / 1024))
