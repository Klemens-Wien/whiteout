import { useEffect, useState } from 'react'
import { legends, originOf, realAthlete, type Origin, type RealAthlete } from '../data/athletes/index.ts'
import { NATIONS, nationByCode } from '../data/nations.ts'
import { BIB } from '../game/bibs.ts'
import { director } from '../game/director.ts'
import { look } from '../game/flow.ts'
import type { Outfit } from '../render/athlete/AthleteModel.ts'
import { suitsReady } from '../render/athlete/suits.ts'
import { jumpRating, overall, xcRating, type Athlete, type Gender, type RaceStyle } from '../sim/athlete.ts'
import type { BibRole } from '../sim/competition.ts'
import { isJunior, tableOf } from '../sim/season.ts'
import { game, roster, useGame } from '../state/store.ts'
import { Btn, Facts, Flag, Page, Rows, Seg, SkillBars } from './kit.tsx'
import { lastSetup } from './setupReturn.ts'
import { TurnArea, turnTo } from './TurnArea.tsx'

type Klass = Gender | 'junior'
type OriginFilter = 'all' | Origin
const ORIGIN_LABEL: Record<Origin, string> = { active: 'Aktiv', former: 'Ehemalig', fictional: 'Erfunden' }
const STYLE_LABEL: Record<RaceStyle, string> = { front: 'Frontläufer', pack: 'Taktiker', closer: 'Finisher', climber: 'Bergläufer' }

export function Athletes() {
  const picking = useGame((s) => s.tab) === 'pick', [selected, setSelected] = useState<Athlete | null>(null)
  return selected
    ? <AthleteDetail athlete={selected} back={() => setSelected(null)} chosen={() => (picking ? game().go(...lastSetup()) : setSelected(null))} />
    : <AthleteList picking={picking} select={setSelected} />
}

const everyone = () => { const career = game().save.career; return [...(career ? [career.athlete] : []), ...roster(), ...legends()] }

function AthleteList({ picking, select }: { picking: boolean; select: (a: Athlete) => void }) {
  const quick = useGame((s) => s.save.quick), year = useGame((s) => s.save.year)
  const [klass, setKlass] = useState<Klass>(quick.gender), [origin, setOrigin] = useState<OriginFilter>('all'), [nation, setNation] = useState('')
  const inKlass = (a: Athlete) => (klass === 'junior' ? isJunior(a, year) && (!picking || a.gender === quick.gender) : a.gender === klass)
  const list = everyone().filter((a) => inKlass(a) && (origin === 'all' || originOf(a.id) === origin) && (!nation || a.nation === nation)).sort((a, b) => overall(b.skills) - overall(a.skills))
  const klasses: [Klass, string][] = picking ? [[quick.gender, quick.gender === 'm' ? 'Männer' : 'Frauen'], ['junior', 'Junioren']] : [['m', 'Männer'], ['w', 'Frauen'], ['junior', 'Junioren']]
  return <Page title={picking ? 'Athlet wählen' : 'Athleten'} back={() => (picking ? game().go(...lastSetup()) : game().go('home'))}>
    <div className="cols filters">
      <Seg label="Klasse" v={klass} set={setKlass} items={klasses} />
      <Seg label="Status" v={origin} set={setOrigin} items={[['all', 'Alle'], ['active', 'Aktiv'], ['former', 'Ehemalig'], ['fictional', 'Erfunden']]} />
      <div className="field"><label htmlFor="nat">Nation</label><select id="nat" value={nation} onChange={(e) => setNation(e.target.value)}><option value="">Alle Nationen</option>{NATIONS.map((n) => <option key={n.code} value={n.code}>{n.name}</option>)}</select></div>
    </div>
    {list.length ? <Rows list={list.map((a, i) => ({ key: a.id, pl: i + 1, nation: a.nation, name: `${a.first} ${a.last}`, sub: a.id === 'me' ? 'deine Karriere' : ORIGIN_LABEL[originOf(a.id)], v: overall(a.skills), v2: 'Spielstärke', me: a.id === quick.athlete, on: () => select(a) }))} />
      : <p className="empty">Zu dieser Auswahl gibt es niemanden. Ändere Status oder Nation.</p>}
  </Page>
}

interface OutfitView { outfit: Outfit; nation: string; bib: number; role: BibRole | 'none' | 'team' }

function useAthleteModel(athlete: Athlete, view: OutfitView) {
  const idle = useGame((s) => s.loading === null)
  useEffect(() => {
    let current = true
    void suitsReady([view.nation]).then(() => {
      if (!current || !director.show) return
      const role = view.role === 'none' || view.role === 'team' ? undefined : view.role
      const options = look({ ...athlete, nation: view.nation }, view.outfit === 'jump' ? 'jump' : 'xc', view.bib, role, view.role === 'team')
      director.show.side = 0.42
      director.show.figure(view.outfit === 'podium' ? { ...options, outfit: 'podium', bib: undefined } : options, athlete.id + JSON.stringify(view))
    })
    return () => { current = false }
  }, [athlete, view, idle])
}

function AthleteDetail({ athlete, back, chosen }: { athlete: Athlete; back: () => void; chosen: () => void }) {
  const real = realAthlete(athlete.id), [tab, setTab] = useState('profile'), patch = useGame((s) => s.patch)
  const [view, setView] = useState<OutfitView>({ outfit: 'xc', nation: athlete.nation, bib: 1, role: 'none' })
  useAthleteModel(athlete, view)
  const choose = () => { patch(() => ({ quick: { athlete: athlete.id, gender: athlete.gender } })); game().say(`${athlete.last} startet für dich.`); chosen() }
  return <Page half="l" title={`${athlete.first} ${athlete.last}`} back={back} right={<Flag n={athlete.nation} />} behind={<TurnArea label="Athlet drehen: ziehen oder Pfeiltasten" />}
    tabs={{ v: tab, items: [['profile', 'Profil'], ['skills', 'Werte'], ['outfit', 'Ausrüstung']], set: setTab }}
    foot={<><span className="grow mute small">Zum Drehen über das Modell ziehen.</span><Btn pri id="choose" on={choose}>Mit {athlete.first} starten</Btn></>}>
    {tab === 'profile' && (real ? <RealProfile real={real} /> : <InventedProfile athlete={athlete} />)}
    {tab === 'skills' && <Skills athlete={athlete} />}
    {tab === 'outfit' && <OutfitPanel view={view} change={(part) => setView({ ...view, ...part })} />}
  </Page>
}

const germanDate = (iso: string) => iso.split('-').reverse().map((part) => String(Number(part))).join('.')
const UNKNOWN = <span className="mute small">nicht belegt</span>

function RealProfile({ real }: { real: RealAthlete }) {
  const series = useGame((s) => s.save.series), inGame = series && tableOf(series.points).find((t) => t.id === real.id), stats = real.stats
  const numbers: [string, number | undefined][] = [['Starts', stats?.starts], ['Podien', stats?.podiums], ['Siege', stats?.wins], ['Gesamtweltcup', stats?.overallTitles], ['Olympiamedaillen', stats?.olympicMedals]]
  const known = numbers.filter((n): n is [string, number] => n[1] !== undefined)
  return <div className="stack">
    <p><b className={`status ${real.status}`}>{ORIGIN_LABEL[real.status]}</b> {nationByCode(real.nation).name}</p>
    <Facts list={[['Geboren', real.born ? germanDate(real.born) : UNKNOWN], ['Herkunft', real.place ?? UNKNOWN], ['Verein', real.club ?? UNKNOWN]]} />
    {real.season && <p>{real.season}.</p>}
    {real.worldCup && <p>Gesamtweltcup {real.worldCup.season}: Platz {real.worldCup.rank}</p>}
    {inGame && <p>Weltcup in deinem Spiel: Platz {inGame.rank} mit {inGame.points} Punkten</p>}
    {known.length > 0 && <><h2>Weltcup und Olympia</h2><Facts list={known} /><p className="mute small">Stand: {stats!.asOf}</p></>}
    <h2>Erfolge</h2><ul className="plain">{real.achievements.map((text) => <li key={text}>{text}</li>)}</ul>
    <h2>Quellen</h2><ul className="plain small">{real.sources.map((url) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{new URL(url).hostname.replace('www.', '')}</a></li>)}</ul>
    <p className="mute small">Gesicht, Körperbau und Spielwerte sind für dieses Spiel erfunden. Das Modell ist kein Abbild der echten Person.</p>
  </div>
}

function InventedProfile({ athlete }: { athlete: Athlete }) {
  const save = game().save, mine = athlete.id === 'me', year = mine ? save.career!.year : save.year
  return <div className="stack">
    <p><b className="status fictional">{mine ? 'Deine Karriere' : ORIGIN_LABEL.fictional}</b> {nationByCode(athlete.nation).name}</p>
    <Facts list={[['Alter', year - athlete.birthYear], ['Renntyp', STYLE_LABEL[athlete.style]], ['Spielstärke', overall(athlete.skills)]]} />
    {!mine && <p className="mute small">Diese Person ist erfunden.</p>}
  </div>
}

function Skills({ athlete }: { athlete: Athlete }) {
  return <div className="stack">
    <Facts list={[['Springen', Math.round(jumpRating(athlete.skills))], ['Langlauf', Math.round(xcRating(athlete.skills))], ['Gesamt', overall(athlete.skills)], ['Renntyp', STYLE_LABEL[athlete.style]]]} />
    <SkillBars s={athlete.skills} />
    <p className="mute small">Eigene Einschätzung für das Spiel, keine offiziellen Werte.</p>
  </div>
}

function OutfitPanel({ view, change }: { view: OutfitView; change: (part: Partial<OutfitView>) => void }) {
  const setBib = (text: string) => change({ bib: Math.max(1, Math.min(99, Number(text.replace(/\D/g, '')) || 1)) })
  return <div className="stack">
    <Seg label="Ausrüstung" v={view.outfit} set={(outfit) => change({ outfit })} items={[['jump', 'Springen'], ['xc', 'Langlauf'], ['podium', 'Siegerehrung']]} />
    <div className="field"><span className="lab">Ansicht</span><div className="seg" role="group" aria-label="Ansicht">{([['Vorne', 0], ['Seite', Math.PI / 2], ['Hinten', Math.PI]] as const).map(([name, angle]) => <button type="button" key={name} onClick={() => turnTo(angle)}>{name}</button>)}</div></div>
    <Seg label="Startnummerntrikot" v={view.role} set={(role) => change({ role })} items={[['none', 'Normal'], ['leader', BIB.leader.label], ['jumper', BIB.jumper.label], ['skier', BIB.skier.label], ['team', 'Team']]} />
    <div className="field"><label htmlFor="view-bib">Startnummer (1 bis 99)</label><input id="view-bib" type="text" inputMode="numeric" value={view.bib} onChange={(e) => setBib(e.target.value)} /></div>
    <div className="field"><label htmlFor="view-nation">Nationalanzug ansehen</label><select id="view-nation" value={view.nation} onChange={(e) => change({ nation: e.target.value })}>{NATIONS.map((n) => <option key={n.code} value={n.code}>{n.name}</option>)}</select></div>
    <p className="mute small">Alle Anzüge, Helme und Marken sind eigene Entwürfe, keine Kopien der echten Teamkleidung.</p>
  </div>
}
