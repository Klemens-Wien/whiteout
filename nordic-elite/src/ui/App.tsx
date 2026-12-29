import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useState } from 'react'
import type * as THREE from 'three'
import { director, pickQuality } from '../game/director.ts'
import { leave } from '../game/flow.ts'
import { restartDrill } from '../game/training.ts'
import { installControls } from '../input/install.ts'
import { Stage } from '../render/Stage.ts'
import { game, mark, useGame } from '../state/store.ts'
import { startAudio } from '../audio/audio.ts'
import { hushSpeaker, startSpeaker } from '../audio/speaker.ts'
import { CareerScreen, Create } from './Career.tsx'
import { EventScreen } from './Event.tsx'
import { JumpHudView } from './hud/JumpHud.tsx'
import { RaceHudView } from './hud/RaceHud.tsx'
import { Home, openMenuVenue, showHero } from './Home.tsx'
import { Btn } from './kit.tsx'
import { Modes } from './Modes.tsx'
import { Venues } from './Venues.tsx'
import { Athletes } from './Athletes.tsx'
import { ControlGuide } from './ControlGuide.tsx'
import { Help } from './Help.tsx'
import { Ranks, SettingsScreen, StatsScreen } from './More.tsx'
import { rememberSetup } from './setupReturn.ts'
import { Room } from './Online.tsx'
import { SeriesHub } from './Series.tsx'
import { Quick } from './Quick.tsx'
import { Comps } from './Setup.tsx'
import { Training } from './training/Training.tsx'
import { coarse } from './Touch.tsx'
import { Tutorial } from './Tutorial.tsx'

function Loop() {
  const gl = useThree((s) => s.gl), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, size = useThree((s) => s.size), setDpr = useThree((s) => s.setDpr), stage = useMemo(() => new Stage(gl, camera), [gl, camera])
  useEffect(() => {
    director.attach(stage); let q = pickQuality(); const dpr = (k: number) => setDpr(Math.min(devicePixelRatio, q.dpr) * k); stage.onScale = dpr; director.onQuality = (n) => { q = n; dpr(stage.scale) }; dpr(1)
    game().set({ ready: true }); void openMenuVenue(); return () => stage.dispose()
  }, [stage, setDpr])
  useEffect(() => { stage.resize(size.width, size.height) }, [stage, size])
  useFrame((_, dt) => director.frame(dt), 1)
  return null
}
/** Said once: portrait works, landscape shows more. */
function suggestLandscape() {
  if (!coarse() || !matchMedia('(orientation: portrait)').matches || game().save.seen.includes('landscape')) return
  mark('landscape'); game().say('Im Querformat siehst du mehr und hast mehr Platz für die Daumen.')
}
function Pause() {
  const set = useGame((s) => s.set), ses = useGame((s) => s.session), s = useGame((q) => q.save.settings), setting = useGame((q) => q.setting), [sure, setSure] = useState(false), resume = () => { set({ paused: false }); if (director.play) director.play.paused = false }
  return <div className="modal" role="dialog" aria-label="Pause"><div><h1>Pause</h1><Btn pri id="resume" on={resume}>Weiter</Btn>{ses?.drill && <Btn id="again" on={restartDrill}>{ses.drill.kind === 'race' ? 'Neu starten' : 'Sprung neu beginnen'}</Btn>}<Btn on={() => setting({ tips: !s.tips })}>Hinweise {s.tips ? 'ausblenden' : 'einblenden'}</Btn><Btn on={() => setting({ master: s.master > 0 ? 0 : 0.9 })}>Ton {s.master > 0 ? 'aus' : 'ein'}</Btn><Btn bad on={() => { if (!sure && ses?.ctx.kind !== 'practice' && ses?.ctx.kind !== 'trial' && ses?.ctx.kind !== 'lesson') { setSure(true); return } leave() }}>{sure ? 'Ohne Ergebnis beenden' : 'Beenden'}</Btn>{sure && <p className="mute small">Der Wettbewerb wird abgebrochen und nicht gewertet.</p>}</div></div>
}
export const Screens = () => {
  const screen = useGame((s) => s.screen), ses = useGame((s) => s.session); useGame((s) => s.v)
  switch (screen) {
    case 'quick': return <Quick />; case 'comps': return <Comps />; case 'series': return <SeriesHub />; case 'training': return <Training />; case 'athletes': return <Athletes />; case 'ranks': return <Ranks />; case 'stats': return <StatsScreen />; case 'settings': return <SettingsScreen />
    case 'career': return <CareerScreen />; case 'create': return <Create />; case 'help': return <Help />; case 'controls': return <ControlGuide />; case 'room': return <Room />; case 'tutorial': return <Tutorial />; case 'modes': return <Modes />; case 'venues': return <Venues />; case 'event': return ses?.comp ? <EventScreen /> : <Home />
    case 'play': return director.jump ? <JumpHudView key={`${ses?.order}${ses?.phase === 'watch'}${ses?.drill?.round}`} /> : director.race ? <RaceHudView key={ses?.drill?.round} /> : null
    default: return <Home />
  }
}
export function App() {
  const load = useGame((s) => s.loading), toast = useGame((s) => s.toast), paused = useGame((s) => s.paused), screen = useGame((s) => s.screen), err = useGame((s) => s.error), ready = useGame((s) => s.ready), idle = load === null
  useEffect(() => { startAudio(); startSpeaker(); const p = () => { const g = game(); if (g.screen === 'play' && director.play && !g.loading && g.session?.phase !== 'card' && g.session?.phase !== 'trialcard') { const v = !g.paused; g.set({ paused: v }); director.play.paused = v } }; const uninstall = installControls(p); const hid = () => { if (document.hidden && !game().paused) p() }; document.addEventListener('visibilitychange', hid); return () => { document.removeEventListener('visibilitychange', hid); uninstall() } }, [])
  useEffect(() => { rememberSetup(screen); hushSpeaker(); if (screen === 'home' && ready && director.show && director.stage?.venue) { director.stop(); void showHero() } }, [screen, ready, idle])
  useEffect(() => { if (screen === 'play') suggestLandscape() }, [screen])
  return <>
    <Canvas className="gl" style={{ position: 'fixed', inset: 0 }} dpr={1} gl={{ antialias: true, powerPreference: 'high-performance', alpha: false, stencil: false }} onCreated={({ gl }) => { gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); game().set({ error: 'Die Grafik wurde vom Gerät angehalten. Lade die Seite neu, dein Spielstand ist gesichert.' }) }) }} fallback={<p style={{ padding: 20 }}>Dieser Browser kann kein WebGL 2. NORDIC ELITE braucht es für die 3D-Darstellung.</p>}><Loop /></Canvas>
    {(!load || load.beside) && <Screens />}
    {load?.beside && <div className="loadbeside" role="status"><span>{load.text} wird geladen</span><i style={{ '--w': `${Math.round(load.f * 100)}%` } as never} /></div>}
    {load && !load.beside && <div className="load" role="status"><h1>{load.text}</h1><i style={{ '--w': `${Math.round(load.f * 100)}%` } as never} /></div>}
    {paused && !load && <Pause />}{toast && <div className="toast" role="status">{toast}</div>}
    {err && <div className="modal" role="alertdialog"><div><h2>Etwas ist schiefgegangen</h2><p>{err}</p><Btn pri on={() => location.reload()}>Neu laden</Btn></div></div>}
  </>
}
