import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import type * as THREE from 'three'
import { FORMATS } from '../data/rules.ts'
import { VENUES, rollConditions, venueById } from '../data/venues.ts'
import { director, pickQuality } from '../game/director.ts'
import { leave, look } from '../game/flow.ts'
import { myAthlete } from '../game/quick.ts'
import { installControls } from '../input/install.ts'
import { Stage } from '../render/Stage.ts'
import { suitsReady } from '../render/athlete/suits.ts'
import type { Athlete } from '../sim/athlete.ts'
import { TIER_NAME, nextEvent } from '../sim/career.ts'
import { roster, game, useGame, type Screen } from '../state/store.ts'
import { startAudio } from '../audio/audio.ts'
import { CareerScreen, Create } from './Career.tsx'
import { EventScreen } from './Event.tsx'
import { JumpHudView, RaceHudView } from './Hud.tsx'
import { Btn, Icon, IconBtn } from './kit.tsx'
import { Athletes } from './Athletes.tsx'
import { Help } from './Help.tsx'
import { Ranks, SettingsScreen, StatsScreen } from './More.tsx'
import { rememberSetup } from './setupReturn.ts'
import { Room } from './Online.tsx'
import { SeriesHub } from './Series.tsx'
import { Comps, Quick, Training } from './Setup.tsx'
import { Tutorial } from './Tutorial.tsx'

function Loop() {
  const gl = useThree((s) => s.gl), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, size = useThree((s) => s.size), setDpr = useThree((s) => s.setDpr), stage = useMemo(() => new Stage(gl, camera), [gl, camera])
  useEffect(() => {
    director.attach(stage); let q = pickQuality(); const dpr = (k: number) => setDpr(Math.min(devicePixelRatio, q.dpr) * k); stage.onScale = dpr; director.onQuality = (n) => { q = n; dpr(stage.scale) }; dpr(1)
    game().set({ ready: true }); void menuVenue(); return () => stage.dispose()
  }, [stage, setDpr])
  useEffect(() => { stage.resize(size.width, size.height) }, [stage, size])
  useFrame((_, dt) => director.frame(dt), 1)
  return null
}
/** Venue behind the menus: where the career continues, otherwise the home stadium. */
async function menuVenue() { const c = game().save.career, e = c && nextEvent(c), v = e ? venueById(e.venue) : VENUES[0]!, k = rollConditions(v, 7); await director.venue(v, { ...k, weather: 'sun', hour: 14, tempC: Math.min(-3, k.tempC), wind: { mean: 0.6, gust: 0.5, cross: 0.4 } }, 'race', 'NORDIC ELITE'); await suitsReady(heroPair().map((a) => a.nation)); hero() }
/** The own athlete in skiing gear and the best of the other class in jumping gear. */
function heroPair(): [Athlete, Athlete] {
  const own = game().save.career?.athlete ?? myAthlete()
  return [own, roster().find((a) => a.gender !== own.gender)!]
}
function hero() {
  if (game().screen !== 'home' || !director.show) return
  const career = game().save.career, [own, other] = heroPair()
  director.show.side = 0.46
  director.show.hero(look(own, 'xc', career?.bib ?? 1), look(other, 'jump', 2), `${own.id}${career?.helmet}`)
}

const MENU: [Screen, string][] = [['quick', 'Schnelles Spiel'], ['comps', 'Wettbewerbe'], ['series', 'Weltcup'], ['training', 'Training'], ['athletes', 'Athleten'], ['ranks', 'Ranglisten'], ['stats', 'Statistiken'], ['settings', 'Einstellungen']]
function Home() {
  const c = useGame((s) => s.save.career), go = useGame((s) => s.go), e = c && nextEvent(c)
  return <main className="home"><div className="shade" /><div className="menuwrap stack"><h1 className="brand">NORDIC<span>ELITE</span></h1><div className="stack" style={{ gap: 8 }}>
    <button type="button" id="career" className="slab" onClick={() => go('career')}><span><b>Karriere</b><small>{c ? (e ? `${c.athlete.last}, ${TIER_NAME[c.tier]}, Woche ${c.week}: ${e.name}, ${FORMATS[e.format].short}` : `${c.athlete.last}, ${TIER_NAME[c.tier]}, Woche ${c.week}`) : 'Vom Juniorencup bis zum Gesamtweltcup'}</small></span><Icon i="next" /></button>
    <nav className="menu" aria-label="Hauptmenü">{MENU.map(([s, t]) => <button type="button" key={s} onClick={() => go(s, s === 'series' ? 'series' : '')}>{t}</button>)}</nav></div></div>
    <div style={{ position: 'absolute', right: 'var(--sr)', top: 'calc(var(--st) + 12px)' }}><IconBtn i="help" label="So wird gespielt" on={() => go('help')} /></div></main>
}
function Pause() {
  const set = useGame((s) => s.set), ses = useGame((s) => s.session), s = useGame((q) => q.save.settings), setting = useGame((q) => q.setting), [sure, setSure] = useState(false), resume = () => { set({ paused: false }); if (director.play) director.play.paused = false }
  return <div className="modal" role="dialog" aria-label="Pause"><div><h1>Pause</h1><Btn pri id="resume" on={resume}>Weiter</Btn><Btn on={() => setting({ tips: !s.tips })}>Hinweise {s.tips ? 'ausblenden' : 'einblenden'}</Btn><Btn on={() => setting({ master: s.master > 0 ? 0 : 0.9 })}>Ton {s.master > 0 ? 'aus' : 'ein'}</Btn><Btn bad on={() => { if (!sure && ses?.ctx.kind !== 'practice' && ses?.ctx.kind !== 'trial' && ses?.ctx.kind !== 'lesson') { setSure(true); return } leave() }}>{sure ? 'Ohne Ergebnis beenden' : 'Beenden'}</Btn>{sure && <p className="mute small">Der Wettbewerb wird abgebrochen und nicht gewertet.</p>}</div></div>
}
const UI = () => {
  const screen = useGame((s) => s.screen), ses = useGame((s) => s.session); useGame((s) => s.v)
  switch (screen) {
    case 'quick': return <Quick />; case 'comps': return <Comps />; case 'series': return <SeriesHub />; case 'training': return <Training />; case 'athletes': return <Athletes />; case 'ranks': return <Ranks />; case 'stats': return <StatsScreen />; case 'settings': return <SettingsScreen />
    case 'career': return <CareerScreen />; case 'create': return <Create />; case 'help': return <Help />; case 'room': return <Room />; case 'tutorial': return <Tutorial />; case 'event': return ses?.comp ? <EventScreen /> : <Home />
    case 'play': return director.jump ? <JumpHudView key={`${ses?.order}${ses?.phase === 'watch'}`} /> : director.race ? <RaceHudView /> : null
    default: return <Home />
  }
}
export function App() {
  const load = useGame((s) => s.loading), toast = useGame((s) => s.toast), paused = useGame((s) => s.paused), screen = useGame((s) => s.screen), err = useGame((s) => s.error), ready = useGame((s) => s.ready)
  useEffect(() => { startAudio(); const p = () => { const g = game(); if (g.screen === 'play' && director.play && !g.loading && g.session?.phase !== 'card' && g.session?.phase !== 'trialcard') { const v = !g.paused; g.set({ paused: v }); director.play.paused = v } }; const uninstall = installControls(p); const hid = () => { if (document.hidden && !game().paused) p() }; document.addEventListener('visibilitychange', hid); return () => { document.removeEventListener('visibilitychange', hid); uninstall() } }, [])
  useEffect(() => { rememberSetup(screen); if (screen === 'home' && ready && director.show && director.stage?.venue) { director.stop(); hero() } }, [screen, ready])
  return <>
    <Canvas className="gl" style={{ position: 'fixed', inset: 0 }} dpr={1} gl={{ antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false }} onCreated={({ gl }) => { gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); game().set({ error: 'Die Grafik wurde vom Gerät angehalten. Lade die Seite neu, dein Spielstand ist gesichert.' }) }) }} fallback={<p style={{ padding: 20 }}>Dieser Browser kann kein WebGL 2. NORDIC ELITE braucht es für die 3D-Darstellung.</p>}><Loop /></Canvas>
    {!load && <UI />}
    {load && <div className="load" role="status"><h1>{load.text}</h1><i style={{ '--w': `${Math.round(load.f * 100)}%` } as never} /></div>}
    {paused && !load && <Pause />}{toast && <div className="toast" role="status">{toast}</div>}
    {err && <div className="modal" role="alertdialog"><div><h2>Etwas ist schiefgegangen</h2><p>{err}</p><Btn pri on={() => location.reload()}>Neu laden</Btn></div></div>}
  </>
}
