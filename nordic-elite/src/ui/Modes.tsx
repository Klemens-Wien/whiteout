import { FORMATS } from '../data/rules.ts'
import { LESSONS, lessonMark } from '../game/lessons.ts'
import { TIER_NAME, nextEvent } from '../sim/career.ts'
import { useGame, type Screen } from '../state/store.ts'
import { Icon, Page } from './kit.tsx'
import { Feature } from './select/Feature.tsx'

interface Mode { name: string; text: string; screen: Screen; tab?: string }

/** Everything that can be played, open games first. */
export function Modes() {
  const save = useGame((s) => s.save), go = useGame((s) => s.go), event = save.career && nextEvent(save.career)
  const done = LESSONS.filter((lesson) => save.seen.includes(lessonMark(lesson.id))).length
  const running: Mode[] = [
    ...(save.career ? [{ name: `Karriere: ${save.career.athlete.last}`, text: event ? `Woche ${save.career.week}, ${event.name}` : `Woche ${save.career.week}, ${TIER_NAME[save.career.tier]}`, screen: 'career' as const }] : []),
    ...(save.series && save.series.index < save.series.events.length ? [{ name: save.series.name, text: `Bewerb ${save.series.index + 1} von ${save.series.events.length}: ${FORMATS[save.series.events[save.series.index]!.format].name}`, screen: 'series' as const, tab: 'series' }] : []),
    ...(save.cup && save.cup.index < save.cup.events.length ? [{ name: save.cup.name, text: `Bewerb ${save.cup.index + 1} von ${save.cup.events.length}`, screen: 'series' as const, tab: 'cup' }] : []),
  ]
  const modes: Mode[] = [
    { name: 'Schneller Bewerb', text: 'Ort, Format und Gegner wählen, sofort starten.', screen: 'quick' },
    ...(save.career ? [] : [{ name: 'Karriere', text: 'Eigenen Athleten anlegen und bis in den Weltcup führen.', screen: 'career' as const }]),
    ...(save.series ? [] : [{ name: 'Weltcupsaison', text: 'Alle Stationen, Gelbes Trikot und Nationenwertung.', screen: 'series' as const, tab: 'series' }]),
    { name: 'Team und Sonderformate', text: 'Staffel, Team Sprint, Mixed, Massenstart, Compact, Elimination.', screen: 'comps', tab: 'single' },
    { name: 'Turniere', text: 'Weltmeisterschaft, Seefeld-Triple oder ein eigenes Turnier.', screen: 'comps' },
    { name: 'Training', text: 'Sprünge und Streckenabschnitte wiederholen, mit Auswertung. Bestenjagd und Wochenaufgabe.', screen: 'training' },
    { name: 'Steuerung üben', text: done === LESSONS.length ? 'Alle Übungen geschafft.' : `${done} von ${LESSONS.length} Übungen geschafft.`, screen: 'tutorial' },
    { name: 'Ranglisten', text: 'Bestwerte, Herausforderung per Code, Online.', screen: 'ranks' },
  ]
  const button = (mode: Mode) => <button type="button" key={mode.name} onClick={() => go(mode.screen, mode.tab ?? '')}><span><b>{mode.name}</b><span className="mute small">{mode.text}</span></span><Icon i="next" /></button>
  return <Page title="Spielen">
    <Feature /><div className="cols" style={{ marginTop: 16 }}>
      {running.length > 0 && <section className="stack"><h2>Fortsetzen</h2><div className="pick">{running.map(button)}</div></section>}
      <section className="stack">{running.length > 0 && <h2>Neu beginnen</h2>}<div className="pick">{modes.map(button)}</div></section>
    </div>
  </Page>
}
