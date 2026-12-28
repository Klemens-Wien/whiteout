import { useEffect, useState } from 'react'
import { ACTIONS, ACTION_INFO, DEFAULT_KEYS, DEFAULT_PAD, PAD_BUTTON_NAME, assign, completeBindings, keyName, unassigned, type Action } from '../input/actions.ts'
import { activePad } from '../input/gamepad.ts'
import { LEVELS, LEVEL_NAME, levelOf, type ControlLevel } from '../input/levels.ts'
import { game, useGame } from '../state/store.ts'
import { Btn, Range, Seg, Switch, useTick } from './kit.tsx'
import { padKind } from './pad/layout.ts'
import { PadEditor, coarse } from './Touch.tsx'

type Part = 'level' | 'touch' | 'keys' | 'pad'
const LEVEL_TEXT: Record<ControlLevel, string> = {
  easy: 'Hocke, Bremsen und Landung helfen mit, der Rhythmus verzeiht viel. Abspringen durch Tippen.',
  standard: 'Du machst alles selbst, das Gleichgewicht wird gedämpft. Halten für die Hocke, loslassen zum Absprung.',
  pro: 'Keine Hilfen, enges Zeitfenster. Den Telemark musst du nach der Landung halten.',
}

export function ControlSettings() {
  const [part, setPart] = useState<Part>(coarse() ? 'touch' : 'keys'), [open, setOpen] = useState<Part>('level')
  const choose = (next: Part) => { setOpen(next); if (next !== 'level') setPart(next) }
  return <>
    <Seg label="Bereich" v={open} set={choose} items={[['level', 'Stufe und Hilfen'], ['touch', 'Touch'], ['keys', 'Tastatur'], ['pad', 'Gamepad']]} />
    {open === 'level' && <LevelPart />}
    {open === 'touch' && <TouchPart />}
    {open === 'keys' && <KeyPart />}
    {open === 'pad' && <GamepadPart />}
    {open === 'level' && <p className="mute small">Tasten und Größen findest du unter {part === 'touch' ? 'Touch' : 'Tastatur'}.</p>}
  </>
}

function LevelPart() {
  const s = useGame((q) => q.save.settings), set = useGame((q) => q.setting), level = levelOf(s)
  return <>
    <Seg label="Steuerungsstufe" v={level ?? 'own'} set={(next) => { if (next !== 'own') set(LEVELS[next]) }} items={[...(Object.keys(LEVELS) as ControlLevel[]).map((id) => [id, LEVEL_NAME[id]] as const), ...(level ? [] : [['own', 'Eigene'] as const])]} />
    <p className="mute">{level ? LEVEL_TEXT[level] : 'Du hast einzelne Werte geändert.'}</p>
    <div className="row wraprow"><Btn on={() => game().go('tutorial')}>Steuerung üben</Btn><Btn ghost on={() => game().go('controls')}>Alle Tasten ansehen</Btn></div>
    <Seg label="Abstoß im Langlauf" v={s.scheme} set={(scheme) => set({ scheme })} items={[['poles', 'Vier Tasten'], ['stroke', 'Eine Taste, eigener Rhythmus'], ['load', 'Eine Taste, halten und loslassen'], ['beat', 'Tempo wählen, Takt vorgegeben']]} />
    {s.scheme === 'poles' && <Switch label="Beschleunigen und Sprint rasten ein" sub="Aus: Sie wirken nur, solange du sie hältst" v={s.latch} set={(latch) => set({ latch })} />}
    <Seg label="Absprung" v={s.takeoff} set={(takeoff) => set({ takeoff })} items={[['release', 'Halten und loslassen'], ['tap', 'Tippen']]} />
    <Range label="Hilfe beim Gleichgewicht" v={s.balance} set={(balance) => set({ balance })} />
    <Range label="Hilfe in Kurven" v={s.corner} set={(corner) => set({ corner })} />
    <Range label="Nachsicht beim Rhythmus" v={s.rhythm} set={(rhythm) => set({ rhythm })} />
    <Range label="Abstöße, die der Athlet allein weiterläuft" v={s.carry} set={(carry) => set({ carry })} min={0} max={4} step={1} show={String(s.carry)} />
    <Switch label="Hocke von selbst" v={s.autoTuck} set={(autoTuck) => set({ autoTuck })} />
    <Switch label="Bremsen vor engen Kurven" v={s.autoBrake} set={(autoBrake) => set({ autoBrake })} />
    <Switch label="Verpassten Absprung nachholen" v={s.autoJump} set={(autoJump) => set({ autoJump })} />
    <Switch label="Verpasste Landung setzen" v={s.autoLand} set={(autoLand) => set({ autoLand })} />
    <Switch label="Telemark halten" sub="Nach der Landung gedrückt halten, bis er sitzt" v={s.holdLanding} set={(holdLanding) => set({ holdLanding })} />
    <Switch label="Hinweise im Spiel" v={s.tips} set={(tips) => set({ tips })} />
    <Range label="Signale früher zeigen" v={s.lag} set={(lag) => set({ lag })} min={0} max={120} step={10} show={`${s.lag} ms`} />
    <p className="mute small">Hilfen dämpfen nur deine eigenen Fehler oder drücken rechtzeitig für dich. Kein Regler verändert Weiten, Noten oder Gegner. In Ranglisten gelten für alle dieselben Werte. Zeig Signale früher, wenn dein Gerät spürbar verzögert reagiert.</p>
  </>
}

function TouchPart() {
  const s = useGame((q) => q.save.settings), set = useGame((q) => q.setting), [scene, setScene] = useState<'jump' | 'race'>('race')
  return <>
    <Switch label="Linkshändig" sub="Lenken rechts, Tasten links" v={s.lefty} set={(lefty) => set({ lefty })} />
    <Seg label="Lenkung" v={s.stick} set={(stick) => set({ stick })} items={[['float', 'Dort, wo der Daumen aufsetzt'], ['fixed', 'Fester Platz']]} />
    <Range label="Empfindlichkeit der Lenkung" v={s.sens} set={(sens) => set({ sens })} min={0.6} max={1.4} />
    <Range label="Empfindlichkeit beim Umsehen" v={s.lookSens} set={(lookSens) => set({ lookSens })} min={0.4} max={1.6} />
    <Switch label="Wischgeste zum Bremsen" sub="Auf der großen Taste nach unten wischen und halten" v={s.gestures} set={(gestures) => set({ gestures })} />
    <Range label="Größe der Tasten" v={s.btnScale} set={(btnScale) => set({ btnScale })} min={0.9} max={1.35} />
    <Range label="Deckkraft" v={s.btnAlpha} set={(btnAlpha) => set({ btnAlpha })} />
    <Seg label="Tasten verschieben" v={scene} set={setScene} items={[['race', 'Langlauf'], ['jump', 'Springen']]} />
    <PadEditor kind={padKind(scene, s.scheme)} />
    <div><Btn ghost on={() => set({ layout: {}, btnScale: 1, btnAlpha: 0.8 })}>Anordnung zurücksetzen</Btn></div>
    <Switch label="Vibration" sub={'vibrate' in navigator ? undefined : 'Dieser Browser unterstützt keine Vibration'} v={s.vibrate} set={(vibrate) => set({ vibrate })} />
  </>
}

function MissingActions({ list }: { list: Action[] }) {
  return list.length > 0 ? <p className="lead">Ohne Belegung: {list.map((action) => ACTION_INFO[action].name).join(', ')}</p> : null
}
function BindingRow({ name, value, waiting, on }: { name: string; value: string; waiting: boolean; on: () => void }) {
  return <li className="row between bindrow"><span>{name}</span><button type="button" className={`key${waiting ? ' on' : ''}`} onClick={on}>{waiting ? 'Taste drücken …' : value || 'nicht belegt'}</button></li>
}

function KeyPart() {
  const s = useGame((q) => q.save.settings), set = useGame((q) => q.setting), [waiting, setWaiting] = useState<Action | null>(null), keys = completeBindings(s.keys, DEFAULT_KEYS)
  useEffect(() => {
    if (!waiting) return
    const listen = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation()
      if (e.code !== 'Escape') set({ keys: assign(keys, waiting, e.code) })
      setWaiting(null)
    }
    window.addEventListener('keydown', listen, { capture: true })
    return () => window.removeEventListener('keydown', listen, { capture: true })
  })
  return <>
    <p className="mute">Wähle eine Aktion und drücke die neue Taste. Escape pausiert immer. Die Ziffern 1 bis 4 setzen das Tempo direkt.</p>
    <ul>{ACTIONS.map((action) => <BindingRow key={action} name={ACTION_INFO[action].name} value={keys[action].map(keyName).join(' oder ')} waiting={waiting === action} on={() => setWaiting(action)} />)}</ul>
    <MissingActions list={unassigned(keys)} />
    <div><Btn ghost on={() => set({ keys: {} })}>Tasten zurücksetzen</Btn></div>
  </>
}

const padButtonName = (index: number) => PAD_BUTTON_NAME[index] ?? `Taste ${index + 1}`
function GamepadPart() {
  const s = useGame((q) => q.save.settings), set = useGame((q) => q.setting), [waiting, setWaiting] = useState<Action | null>(null), [name, setName] = useState(''), pad = completeBindings(s.pad, DEFAULT_PAD)
  const [armed, setArmed] = useState(false)
  useTick(() => {
    const device = activePad(), pressed = device?.buttons.findIndex((button) => button.pressed) ?? -1
    if ((device?.id ?? '') !== name) setName(device?.id ?? '')
    if (!waiting) return
    if (pressed < 0) { if (!armed) setArmed(true); return }
    if (armed) { set({ pad: assign(pad, waiting, pressed) }); setWaiting(null); setArmed(false) }
  })
  return <>
    <p className={name ? '' : 'mute'}>{name ? `Verbunden: ${name.split('(')[0]}` : 'Kein Gamepad erkannt. Verbinde es und drücke eine beliebige Taste.'}</p>
    <Range label="Empfindlichkeit der Sticks" v={s.padSens} set={(padSens) => set({ padSens })} min={0.6} max={1.6} />
    <Range label="Totzone" v={s.padDead} set={(padDead) => set({ padDead })} min={0.04} max={0.3} step={0.02} />
    <Switch label="Vibration" v={s.vibrate} set={(vibrate) => set({ vibrate })} />
    <p className="mute">Der linke Stick lenkt, der rechte sieht sich um. Die Menütaste pausiert.</p>
    <ul>{ACTIONS.map((action) => <BindingRow key={action} name={ACTION_INFO[action].name} value={pad[action].map(padButtonName).join(' oder ')} waiting={waiting === action} on={() => { setArmed(false); setWaiting(action) }} />)}</ul>
    <MissingActions list={unassigned(pad).filter((action) => action !== 'lookLeft' && action !== 'lookRight')} />
    <div><Btn ghost on={() => set({ pad: {}, padSens: 1, padDead: 0.12 })}>Gamepad zurücksetzen</Btn></div>
  </>
}
