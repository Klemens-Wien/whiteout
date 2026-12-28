import { makeRoster, overall } from '../src/data/roster.ts'
import { VENUES, rollConditions } from '../src/data/venues.ts'
import { FORMATS, type FormatId } from '../src/data/rules.ts'
import { Competition, individualEntries, teamEntries } from '../src/sim/competition.ts'
const roster = makeRoster(1, 2026), men = roster.filter((a) => a.gender === 'm' && !a.id.includes('j')).sort((a, b) => overall(b.skills) - overall(a.skills)), only = process.argv[2]
for (const f of Object.keys(FORMATS) as FormatId[]) {
  if (only && f !== only) continue
  const d = FORMATS[f], v = VENUES[Object.keys(FORMATS).indexOf(f) % 6]!, seed = 100, t0 = performance.now()
  const entries = d.team > 1 ? teamEntries(roster.filter((a) => !a.id.includes('j')), d.team, d.genders ?? ['m', 'm', 'm', 'm'], d.field) : individualEntries(men.slice(0, d.field))
  const c = new Competition({ id: 't', name: d.name, venue: v, hillIndex: 0, format: f, gender: d.genders ? 'x' : 'm', length: only ? 'full' : 'short', seed, cond: rollConditions(v, seed), entries, pressure: 0.5 }), r = c.simulateAll()
  const dist = c.jumps.map((j) => j.score.distance), crash = c.jumps.filter((j) => j.score.crashed).length, tele = c.jumps.filter((j) => j.score.telemark).length
  console.log(`\n${d.name} ${v.name} ${c.spec.cond.weather} gate ${c.baseGate} k=${c.scale.toFixed(2)} ${Math.round(performance.now() - t0)} ms | n=${entries.length} dist ${Math.min(...dist)}..${Math.max(...dist)} K${c.hill.spec.k} HS${c.hill.spec.hs} falls ${crash} telemark ${tele}/${dist.length} race ${(r[0]!.raceTime / 60).toFixed(1)} min`)
  for (const s of [...r.slice(0, 5), r.at(-1)!]) console.log(`  ${s.rank}. ${s.entry.name} ${s.entry.nation} jump#${s.jumpRank} ${s.points} gap ${s.gap.toFixed(1)} ov ${overall(s.entry.athletes[0]!.skills)} ${s.note ?? ''}`)
}
