import { legends } from '../data/athletes/index.ts'
import { FORMATS, formatName, type FormatId } from '../data/rules.ts'
import { rollConditions, venueById } from '../data/venues.ts'
import { overall, type Athlete, type Gender } from '../sim/athlete.ts'
import { Competition } from '../sim/competition.ts'
import { hashSeed } from '../sim/rng.ts'
import { eventCompetition, isJunior, type CupId, type SeasonEvent } from '../sim/season.ts'
import { withWeather, type Conditions } from '../sim/wind.ts'
import { game, roster } from '../state/store.ts'
import { startSession } from './flow.ts'
import { playerControl } from '../input/levels.ts'

/** Athlete the player starts with outside the career. */
export function myAthlete(gender?: Gender): Athlete {
  const s = game().save, all = roster(), g = gender ?? s.quick.gender; if (s.quick.athlete === 'me' && s.career && s.career.athlete.gender === g) return s.career.athlete
  return [...all, ...legends()].find((a) => a.id === s.quick.athlete && a.gender === g) ?? all.filter((a) => a.gender === g && a.nation === (s.profile.nation || 'AUT')).sort((a, b) => overall(b.skills) - overall(a.skills))[0] ?? all.find((a) => a.gender === g)!
}
export interface QuickOptions { venue: string; hill: number; format: FormatId; weather: 'auto' | Conditions['weather']; cup: CupId; seed?: number }
/** A single event with the settings of the quick competition screen. */
export function startQuick(o: QuickOptions) {
  const st = game().save.settings, g = game().save.quick.gender, v = venueById(o.venue), d = FORMATS[o.format], seed = o.seed ?? hashSeed(Date.now(), o.venue, o.format), a = myAthlete(g), year = game().save.year
  const e: SeasonEvent = { id: 'quick', week: 1, cup: o.cup, venue: o.venue, hill: o.hill, format: o.format, seed, name: `${formatName(d, v.hills[o.hill]?.tag === 'Flugschanze')} ${v.place}` }
  let player: Athlete | undefined = a; if (o.cup === 'junior' && !isJunior(a, year)) player = roster().filter((q) => q.gender === a.gender && isJunior(q, year)).sort((x, y) => Number(y.nation === a.nation) - Number(x.nation === a.nation) || overall(y.skills) - overall(x.skills))[0]
  const c = eventCompetition(e, { year, roster: roster(), gender: g, player, length: st.length, assist: playerControl(st), size: st.field, level: st.level })
  if (o.weather === 'auto') return startSession(c, { kind: 'quick' })
  const k = rollConditions(v, seed), w = o.weather
  return startSession(new Competition({ ...c.spec, cond: { ...withWeather(k, w), hour: w === 'night' ? 19 : w === 'dusk' ? 16 : 12 } }), { kind: 'quick' })
}
