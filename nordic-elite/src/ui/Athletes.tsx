import { useMemo, useState } from 'react'
import { legends, originOf, type Origin } from '../data/athletes/index.ts'
import { NATIONS, nationByCode } from '../data/nations.ts'
import type { GearPart } from '../game/gearShots.ts'
import { myAthlete } from '../game/quick.ts'
import { overall, type Athlete, type Gender } from '../sim/athlete.ts'
import { isJunior } from '../sim/season.ts'
import { game, roster, useGame } from '../state/store.ts'
import { GearPanel } from './athletes/Gear.tsx'
import { ORIGIN_LABEL, Profile, STYLE_LABEL, Skills, Status, isMine, ratings } from './athletes/Profiles.tsx'
import { plainView, useAthleteStage } from './athletes/stage.ts'
import { goUp } from './backTo.ts'
import { Btn, Facts, Flag, IconBtn, Page, Rows, Scroll } from './kit.tsx'
import { lastSetup } from './setupReturn.ts'
import { TurnArea, turnTo } from './TurnArea.tsx'

type Klass = Gender | 'junior'
type OriginFilter = 'all' | Origin

export function Athletes() {
  const picking = useGame((s) => s.tab) === 'pick', [open, setOpen] = useState(false), [athlete, setAthlete] = useState<Athlete>(() => myAthlete(game().save.quick.gender))
  const choose = () => { game().patch(() => ({ quick: { athlete: athlete.id, gender: athlete.gender } })); game().say(`${athlete.last} startet für dich.`); if (picking) game().go(...lastSetup()); else setOpen(false) }
  return open ? <AthleteDetail athlete={athlete} back={() => setOpen(false)} choose={choose} /> : <AthleteList picking={picking} athlete={athlete} select={setAthlete} open={() => setOpen(true)} choose={choose} />
}

const everyone = () => { const career = game().save.career; return [...(career ? [career.athlete] : []), ...roster(), ...legends()] }
interface ListProps { picking: boolean; athlete: Athlete; select: (a: Athlete) => void; open: () => void; choose: () => void }
/** Names on one side, the chosen one in 3D on the other. A second press on a name opens the profile. */
function AthleteList({ picking, athlete, select, open, choose }: ListProps) {
  const quick = useGame((s) => s.save.quick), year = useGame((s) => s.save.year)
  const [klass, setKlass] = useState<Klass>(quick.gender), [origin, setOrigin] = useState<OriginFilter>('all'), [nation, setNation] = useState('')
  useAthleteStage(athlete, useMemo(() => plainView(athlete), [athlete]), { place: [0.66, 0.38] })
  const inKlass = (a: Athlete) => (klass === 'junior' ? isJunior(a, year) && (!picking || a.gender === quick.gender) : a.gender === klass)
  const list = everyone().filter((a) => inKlass(a) && (origin === 'all' || originOf(a.id) === origin) && (!nation || a.nation === nation)).sort((a, b) => overall(b.skills) - overall(a.skills))
  const klasses: [Klass, string][] = picking ? [[quick.gender, quick.gender === 'm' ? 'Männer' : 'Frauen'], ['junior', 'Junioren']] : [['m', 'Männer'], ['w', 'Frauen'], ['junior', 'Junioren']]
  return <main className="page roster"><TurnArea label="Athlet drehen: ziehen oder Pfeiltasten" />
    <header className="head"><IconBtn i="back" label="Zurück" on={() => (picking ? game().go(...lastSetup()) : goUp())} /><h1>{picking ? 'Athlet wählen' : 'Athleten'}</h1></header>
    <div className="chips klass" role="group" aria-label="Klasse">{klasses.map(([id, name]) => <button type="button" key={id} className={id === klass ? 'on' : ''} aria-pressed={id === klass} onClick={() => setKlass(id)}>{name}</button>)}</div>
    <section className="names">
      <div className="cols two"><select aria-label="Status" id="origin" value={origin} onChange={(e) => setOrigin(e.target.value as OriginFilter)}><option value="all">Jeder Status</option>{Object.entries(ORIGIN_LABEL).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
        <select aria-label="Nation" id="nat" value={nation} onChange={(e) => setNation(e.target.value)}><option value="">Alle Nationen</option>{NATIONS.map((n) => <option key={n.code} value={n.code}>{n.name}</option>)}</select></div>
      {list.length ? <Scroll><Rows list={list.map((a, i) => ({ key: a.id, pl: i + 1, nation: a.nation, name: `${a.first} ${a.last}`, sub: a.id === quick.athlete ? 'dein Starter' : isMine(a) ? 'deine Karriere' : ORIGIN_LABEL[originOf(a.id)], v: overall(a.skills), me: a.id === athlete.id, on: () => (a.id === athlete.id ? open() : select(a)) }))} /></Scroll>
        : <p className="empty">Zu dieser Auswahl gibt es niemanden. Ändere Status oder Nation.</p>}
    </section>
    <section className="whois" key={athlete.id}><p className="row"><Flag n={athlete.nation} /><span>{nationByCode(athlete.nation).name}</span><Status athlete={athlete} /></p>
      <h2>{athlete.first}<br /><b>{athlete.last}</b></h2>
      <Facts list={[...ratings(athlete), ['Renntyp', STYLE_LABEL[athlete.style]]]} />
      <div className="row wraprow"><Btn pri id="choose" on={choose}>Mit {athlete.first} starten</Btn><Btn id="profile" on={open}>Profil und Ausrüstung</Btn></div></section>
  </main>
}

function AthleteDetail({ athlete, back, choose }: { athlete: Athlete; back: () => void; choose: () => void }) {
  const [tab, setTab] = useState('profile'), [view, setView] = useState(() => plainView(athlete)), [part, setPart] = useState<GearPart | null>(null), gear = tab === 'outfit'
  useAthleteStage(athlete, view, { stance: !gear ? 'portrait' : part === 'poles' ? 'skiing' : 'equipped', part: gear ? part : null })
  return <Page half="l" title={`${athlete.first} ${athlete.last}`} back={back} right={<Flag n={athlete.nation} />} behind={<TurnArea label="Athlet drehen: ziehen oder Pfeiltasten" />}
    tabs={{ v: tab, items: [['profile', 'Profil'], ['skills', 'Werte'], ['outfit', 'Ausrüstung']], set: setTab }}
    foot={<><Turns /><Btn pri id="choose" on={choose}>Mit {athlete.first} starten</Btn></>}>
    {tab === 'profile' && <Profile athlete={athlete} />}
    {tab === 'skills' && <Skills athlete={athlete} />}
    {gear && <GearPanel athlete={athlete} view={view} change={(next) => setView({ ...view, ...next })} part={part} show={setPart} />}
  </Page>
}
const TURNS: [string, number][] = [['Vorne', 0], ['Seite', Math.PI / 2], ['Hinten', Math.PI]]
const Turns = () => <div className="grow chips turns" role="group" aria-label="Ansicht">{TURNS.map(([name, angle]) => <button type="button" key={name} onClick={() => turnTo(angle)}>{name}</button>)}</div>
