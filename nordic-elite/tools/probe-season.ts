import { originOf } from '../src/data/athletes/index.ts'
import { makeRoster } from '../src/data/roster.ts'
import { fullName, type Gender } from '../src/sim/athlete.ts'
import { bookSeries, eventCompetition, makeSeries, tableOf } from '../src/sim/season.ts'

/** Plays World Cup seasons without a player and prints the final standings: node --experimental-strip-types tools/probe-season.ts [m|w] [seasons] */
const gender = (process.argv[2] ?? 'm') as Gender, seasons = Number(process.argv[3] ?? 1)
const roster = makeRoster(1, 2026), byId = new Map(roster.map((a) => [a.id, a]))
for (let season = 0; season < seasons; season++) {
  let series = makeSeries('world', { seed: 100 + season, year: 2026, athlete: roster.find((a) => a.gender === gender)!, length: 'short' })
  const winners: Record<string, number> = {}
  while (series.index < series.events.length) {
    const comp = eventCompetition(series.events[series.index]!, { year: 2026, roster, gender, length: 'short', ranking: series.points, trophies: series.trophies })
    comp.simulateAll()
    if (comp.def.team === 1) { const name = comp.final[0]!.entry.name; winners[name] = (winners[name] ?? 0) + 1 }
    series = bookSeries(series, comp)
  }
  const label = (id: string) => `${fullName(byId.get(id)!)}${originOf(id) === 'active' ? '' : ' (erfunden)'}`
  console.log(`Saison ${season + 1}, Siege:`, winners)
  console.log(tableOf(series.points).slice(0, 12).map((t) => `${t.rank}. ${label(t.id)} ${t.points}`).join('\n'))
  console.log('Springen:', label(tableOf(series.trophies!.jump)[0]!.id), '| Laufen:', label(tableOf(series.trophies!.ski)[0]!.id))
}
