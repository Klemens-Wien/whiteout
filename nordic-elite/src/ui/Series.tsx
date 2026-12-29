import { startSession } from '../game/flow.ts'
import { FORMATS } from '../data/rules.ts'
import { legends } from '../data/athletes/index.ts'
import { nationByCode } from '../data/nations.ts'
import { venueById } from '../data/venues.ts'
import type { Athlete } from '../sim/athlete.ts'
import { CUP_NAME, bookSeries, eventCompetition, nextRoster, tableOf, type Series } from '../sim/season.ts'
import { game, roster, useGame } from '../state/store.ts'
import { Btn, Page, Rows, Scroll } from './kit.tsx'
import { NewSeries } from './Setup.tsx'
import { SpecialStandings } from './SpecialStandings.tsx'
import { playerControl } from '../input/levels.ts'

export const nameIndex = (list: Athlete[]) => new Map(list.map((a) => [a.id, a]))
export function seriesComp(s: Series) {
  const st = game().save.settings, all = roster(!!s.realField), player = s.athleteId === 'me' ? game().save.career?.athlete : [...all, ...legends()].find((a) => a.id === s.athleteId)
  return eventCompetition(s.events[s.index]!, { year: s.year, roster: all, gender: s.gender, player, length: s.length, ranking: s.points, trophies: s.trophies, assist: playerControl(st), level: st.level })
}
export function SeriesHub() {
  const raw = useGame((s) => s.tab), go = useGame((s) => s.go), [slotRaw, tabRaw] = raw.split(':'), slot = slotRaw === 'cup' ? 'cup' : 'series', s = useGame((q) => q.save[slot]), patch = useGame((q) => q.patch), tab = tabRaw || 'cal'
  if (!s) return <Page title="Weltcup"><NewSeries slot="series" replace={false} kinds={[['world', `Weltcupsaison ${game().save.year}/${String(game().save.year + 1).slice(2)}`, 'Von Ruka bis Trondheim, dazu das Seefeld-Triple, das Skifliegen am Kulm und in geraden Jahren die Weltmeisterschaft.']]} /></Page>
  const done = s.index >= s.events.length, idx = nameIndex([...roster(!!s.realField), ...legends(), ...(game().save.career ? [game().save.career!.athlete] : [])]), me = tableOf(s.points).find((t) => t.id === s.athleteId)
  const simOne = () => { const c = seriesComp(s); c.simulateAll(); patch(() => ({ [slot]: bookSeries(s, c) })) }
  const table = tableOf(s.points), champ = Object.keys(s.medals).length > 0, nat = tableOf(s.nations), med = Object.entries(s.medals).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1] || b[1][2] - a[1][2])
  const items: [string, string][] = [['cal', 'Kalender'], ['table', 'Gesamtwertung'], ['special', 'Springen und Laufen'], ['nations', 'Nationen'], ...(champ ? [['medals', 'Medaillen'] as [string, string]] : [])]
  return <Page title={s.name} back={() => go(slot === 'cup' ? 'comps' : 'home')} right={me && <span className="mute small">Platz {me.rank}, {me.points} P.</span>} tabs={{ v: tab, items, set: (t) => go('series', `${slot}:${t}`) }}
    foot={done ? <><span className="grow">{table[0] ? <>Gesamtsieg: <b>{idx.get(table[0].id)?.first} {idx.get(table[0].id)?.last}</b></> : ''}</span><Btn pri on={() => { if (slot === 'series') patch((q) => ({ series: null, year: q.year + 1 })); else patch(() => ({ cup: null })); go(slot === 'cup' ? 'comps' : 'series', slot === 'cup' ? '' : 'series') }}>{slot === 'series' ? 'Neue Saison' : 'Abschließen'}</Btn></> : <><Btn ghost on={simOne}>Simulieren</Btn><span className="sp" /><Btn pri id="next" on={() => void startSession(seriesComp(s), { kind: 'series', slot })}>{`Zu Bewerb ${s.index + 1}`}</Btn></>}>
    {tab === 'cal' ? <ol className="cal">{s.events.map((q, i) => { const v = venueById(q.venue), h = v.hills[Math.min(q.hill, v.hills.length - 1)]!; return <li key={q.id + i} className={i === s.index ? 'now' : ''} data-me={i === s.index || undefined}><span className="wk">{i + 1}</span><span className="nm"><b>{q.name}</b><br /><span className="mute small">{FORMATS[q.format].name}, {h.name} K{h.k}{s.kind === 'world' && q.cup !== 'world' ? `, ${CUP_NAME[q.cup]}` : ''}</span></span><span className="small" style={{ textAlign: 'right' }}>{q.done ? <>{q.winner}<br /><span className="mute">{q.myRank ? `Du: ${q.myRank}.` : ''}</span></> : i === s.index ? 'Als Nächstes' : ''}</span></li> })}</ol>
      : tab === 'special' ? <SpecialStandings ranking={s.points} trophies={s.trophies} athletes={idx} me={s.athleteId} />
      : tab === 'medals' ? <Rows list={med.map(([n, m], i) => ({ key: n, pl: i + 1, nation: n, name: nationByCode(n).name, v: m.join(' / '), v2: 'Gold / Silber / Bronze', top: i < 3 }))} />
        : tab === 'nations' ? (nat.length ? <Rows list={nat.map((t) => ({ key: t.id, pl: t.rank, nation: t.id, name: nationByCode(t.id).name, v: t.points, top: t.rank <= 3 }))} /> : <p className="empty">Noch keine Punkte. Die Wertung beginnt mit dem ersten Bewerb.</p>)
          : table.length ? <Scroll><Rows list={table.slice(0, 60).map((t) => { const a = idx.get(t.id); return { key: t.id, pl: t.rank, nation: a?.nation, name: a ? `${a.first} ${a.last}` : t.id, v: t.points, v2: t.rank > 1 ? `−${table[0]!.points - t.points}` : '', me: t.id === s.athleteId, top: t.rank <= 3 } })} /></Scroll> : <p className="empty">Noch keine Punkte. Die Wertung beginnt mit dem ersten Bewerb.</p>}
  </Page>
}
export const agedRoster = nextRoster
