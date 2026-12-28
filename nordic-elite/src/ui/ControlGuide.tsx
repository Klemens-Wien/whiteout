import { useState } from 'react'
import { ACTION_INFO, DEFAULT_KEYS, DEFAULT_PAD, PAD_BUTTON_NAME, completeBindings, keyName, type Action } from '../input/actions.ts'
import { game, useGame } from '../state/store.ts'
import { Btn, Page, Seg } from './kit.tsx'
import { ActionButton } from './pad/ActionButton.tsx'
import { buttonOf, type ButtonView } from './pad/cue.ts'
import { padKind, piecesOf, place, type PieceId } from './pad/layout.ts'
import { StickView } from './pad/Stick.tsx'

type Scene = 'jump' | 'race'
interface Entry { view: ButtonView; name: string; text: string; action: Action }

/** The states of the buttons as they appear while playing. */
const RACE: Entry[] = [
  { view: buttonOf({ label: 'Stockeinsatz', note: 'im Takt', fill: 0.72 }), action: 'push', name: 'Stockeinsatz', text: 'Die Beine laufen von selbst, du setzt die Stöcke. Tippe, sobald sich der Ring schließt. Ein guter Takt bringt am meisten Tempo.' },
  { view: buttonOf({ label: 'Stockeinsatz', note: 'zu früh', fill: 0.5, tone: 'bad' }), action: 'push', name: 'Rückmeldung', text: 'Grün heißt perfekt, Rot heißt zu früh oder zu spät. Dieselbe Farbe zeigt der Ring im Schnee um den Athleten.' },
  { view: buttonOf({ glyph: 'fast', label: 'Beschleunigen', on: true }), action: 'faster', name: 'Beschleunigen', text: 'Antippen schaltet auf hartes Tempo, noch einmal antippen zurück. Gedrückt halten wirkt nur, solange du hältst.' },
  { view: buttonOf({ glyph: 'tuck', label: 'Hocke', fill: 1, tone: 'go' }), action: 'faster', name: 'Hocke', text: 'Bergab wird Beschleunigen von selbst zur Abfahrtshocke. Ein grüner Ring zeigt, dass sie sich lohnt.' },
  { view: buttonOf({ glyph: 'sprint', label: 'Sprint', fill: 0.68 }), action: 'sprint', name: 'Sprint', text: 'Rastet genauso ein. Der Ring zeigt die Ausdauer. Ist sie leer, endet der Sprint und der Athlet bricht ein.' },
  { view: buttonOf({ glyph: 'curve', label: 'Kurve', fill: 1, tone: 'warn' }), action: 'curve', name: 'Kurve', text: 'Leuchtet gelb, wenn die nächste Kurve für dein Tempo zu eng ist. Halten gibt mehr Halt und kostet etwas Schub.' },
]
const JUMP: Entry[] = [
  { view: buttonOf({ glyph: 'go', label: 'Abfahrt', note: 'jetzt', fill: 1, tone: 'go' }), action: 'push', name: 'Abfahrt', text: 'Bei Grün drücken und gedrückt halten.' },
  { view: buttonOf({ glyph: 'hold', label: 'Hocke', note: 'gut so', on: true }), action: 'push', name: 'Hocke', text: 'Solange du hältst, sitzt der Athlet tief und wird schneller.' },
  { view: buttonOf({ glyph: 'jump', label: 'Absprung', note: 'loslassen', fill: 0.8, on: true }), action: 'push', name: 'Absprung', text: 'Loslassen, wenn sich der Ring schließt. Die Streckung muss genau an der Tischkante enden.' },
  { view: buttonOf({ glyph: 'telemark', label: 'Telemark', note: 'gleich', fill: 0.7 }), action: 'push', name: 'Telemark', text: 'Vor dem Aufsprung drücken, wenn sich der Ring schließt. Zu früh kostet Weite, zu spät Haltungsnoten.' },
  { view: buttonOf({ glyph: 'parallel', label: 'Parallel' }), action: 'second', name: 'Parallele Landung', text: 'Sicherer als der Telemark, bringt aber weniger Noten.' },
]
const STICK_TEXT: Record<Scene, string> = {
  race: 'Zur Seite ziehen lenkt, nach unten ziehen bremst. Der Stick springt dorthin, wo dein Daumen aufsetzt.',
  jump: 'Hält den Athleten im Anlauf, in der Luft und nach der Landung im Gleichgewicht. Leuchtet am Rand ein Bogen, lenke sanft dorthin. Derselbe Bogen steht im Spiel um den Athleten.',
}
/** The state every button shows in the picture of the whole surface. */
const SHOWN: Partial<Record<PieceId, ButtonView>> = { fast: RACE[2]!.view, sprint: RACE[4]!.view, curve: RACE[5]!.view, second: JUMP[4]!.view }

function Surface({ scene }: { scene: Scene }) {
  const s = useGame((q) => q.save.settings), kind = padKind(scene, 'poles')
  return <div className="padedit surface" key={scene}>
    <StickView scene={scene} right={s.lefty} />
    {piecesOf(kind, 'poles').map((piece) => <ActionButton key={piece.id} id={piece.id} big={piece.id === 'push'} style={place(kind, piece, s)} read={() => SHOWN[piece.id] ?? (scene === 'race' ? RACE[0]! : JUMP[3]!).view} />)}
  </div>
}
function EntryRow({ entry }: { entry: Entry }) {
  const s = useGame((q) => q.save.settings), keys = completeBindings(s.keys, DEFAULT_KEYS)[entry.action], pad = completeBindings(s.pad, DEFAULT_PAD)[entry.action]
  return <li><ActionButton id={entry.action === 'faster' ? 'fast' : entry.action} big={entry.action === 'push'} read={() => entry.view} />
    <div><b>{entry.name}</b><p>{entry.text}</p><p className="mute small" title={ACTION_INFO[entry.action].name}>Tastatur: {keys.map(keyName).join(', ')} · Gamepad: {pad.map((index) => PAD_BUTTON_NAME[index]).join(', ')}</p></div></li>
}

/** Every touch element of the running game with its states, drawn by the same components. */
export function ControlGuide() {
  const [scene, setScene] = useState<Scene>('race'), scheme = useGame((q) => q.save.settings.scheme)
  return <Page title="Steuerung" back={() => game().go('help')} foot={<><span className="grow" /><Btn on={() => game().go('settings', 'ctl')}>Anpassen</Btn><Btn pri on={() => game().go('tutorial')}>Üben</Btn></>}>
    <div className="stack">
      <Seg label="Disziplin" v={scene} set={setScene} items={[['race', 'Langlauf'], ['jump', 'Skispringen']]} />
      <Surface scene={scene} />
      {scene === 'race' && scheme !== 'poles' && <p className="lead">Du hast in den Einstellungen eine andere Abstoßart gewählt. Hier siehst du die Standardbelegung mit vier Tasten.</p>}
      <ul className="guide"><li className="stickrow"><StickView scene={scene} right={false} /><div><b>{scene === 'race' ? 'Lenken und Bremsen' : 'Gleichgewicht'}</b><p>{STICK_TEXT[scene]}</p></div></li>
        {(scene === 'race' ? RACE : JUMP).map((entry) => <EntryRow key={entry.name} entry={entry} />)}</ul>
    </div>
  </Page>
}
