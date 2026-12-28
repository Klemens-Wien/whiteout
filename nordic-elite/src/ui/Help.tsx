import type { ReactNode } from 'react'
import { DEFAULT_KEYS, DEFAULT_PAD, PAD_BUTTON_NAME, completeBindings, keyName, type Action } from '../input/actions.ts'
import { game, useGame } from '../state/store.ts'
import { Btn, Page } from './kit.tsx'
import { MapCredits } from './MapCredits.tsx'

const TOUCH: Partial<Record<Action, string>> = { left: 'Lenkdaumen', push: 'Andere Bildschirmhälfte', second: 'Taste Parallel', brake: 'Taste Bremse oder nach unten wischen', lookLeft: 'Oben auf der Abstoßseite ziehen', camera: 'Kamerasymbol' }

/** One table for all devices, always with the current assignment. */
function ControlTable({ rows }: { rows: [Action, string][] }) {
  const s = useGame((q) => q.save.settings), keys = completeBindings(s.keys, DEFAULT_KEYS), pad = completeBindings(s.pad, DEFAULT_PAD)
  const padText = (action: Action): ReactNode => (action === 'left' ? 'Linker Stick' : action === 'lookLeft' ? 'Rechter Stick' : pad[action].map((index) => PAD_BUTTON_NAME[index]).join(', '))
  const keyText = (action: Action) => (action === 'left' ? [...keys.left.slice(0, 1), ...keys.right.slice(0, 1)] : action === 'lookLeft' ? [...keys.lookLeft, ...keys.lookRight] : keys[action]).map(keyName).join(', ')
  return <table className="ctable"><thead><tr><th>Aktion</th><th>Touch</th><th>Tastatur</th><th>Gamepad</th></tr></thead>
    <tbody>{rows.map(([action, name]) => <tr key={action}><th scope="row">{name}</th><td>{TOUCH[action]}</td><td>{keyText(action)}</td><td>{padText(action)}</td></tr>)}</tbody></table>
}
export function Help() {
  const release = useGame((q) => q.save.settings.takeoff) === 'release'
  return <Page title="So wird gespielt" foot={<><span className="grow" /><Btn pri on={() => game().go('tutorial')}>Steuerung üben</Btn></>}>
    <div className="cols">
      <section className="stack"><h2>Skispringen</h2>
        <p>{release ? 'Drück bei Grün und bleib drauf: So sitzt der Athlet tief und wird schnell. Lass los, wenn der Balken das grüne Feld erreicht.' : 'Drück bei Grün, um loszufahren, und noch einmal, wenn der Balken das grüne Feld erreicht.'} Die Streckung dauert 0,3 Sekunden und muss genau an der Kante enden.</p>
        <p>In der Luft den Punkt ruhig in der Mitte halten. Etwas Vorlage trägt weiter, zu viel kippt. Setz den Telemark, bevor die Ski den Schnee berühren: Zu früh kostet Weite, zu spät Haltungsnoten.</p>
      </section>
      <section className="stack"><h2>Langlauf</h2>
        <p>Jeder Druck ist ein Abstoß. Dein Abstand zwischen zwei Abstößen bestimmt das Tempo: am Berg kürzer, in der Ebene länger. Gleichmäßige Abstöße bringen mit derselben Kraft mehr Tempo, Hämmern bringt nichts.</p>
        <p>Hart und Sprint leeren die Reserve, Locker und Gleiten füllen sie. Ist sie leer, bricht der Athlet ein. Im Windschatten sparst du bis zu einem Drittel des Luftwiderstands. Bergab gedrückt halten für die Hocke, vor engen Kurven bremsen und innen anfahren.</p>
      </section>
    </div>
    <h2 style={{ margin: '20px 0 8px' }}>Belegung</h2>
    <ControlTable rows={[['left', 'Lenken, Gleichgewicht'], ['push', 'Abstoß, Hocke, Absprung, Telemark'], ['second', 'Parallele Landung'], ['brake', 'Bremsen'], ['lookLeft', 'Umsehen'], ['camera', 'Kamera wechseln']]} />
    <h2 style={{ margin: '20px 0 8px' }}>Quellen und Rechte</h2>
    <p className="mute small">Namen und Ergebnisse echter Athleten stammen aus den Quellen in der Athletenansicht. Aussehen, Spielstärken und Karriereverläufe sind erfunden. Das Spiel gehört zu keinem Verband und keinem Veranstalter.</p>
    <MapCredits />
  </Page>
}
