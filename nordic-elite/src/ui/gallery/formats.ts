import type { FormatId } from '../../data/rules.ts'
import type { Art } from '../backdrop/Backdrop.tsx'

export interface FormatStory { art: Art; name?: string; text: string; how: string }
/** Picture and explanation of every format. `how` names the rule that decides. */
export const FORMAT_STORY: Record<FormatId, FormatStory> = {
  gundersen: { art: 'gundersen', text: 'Der Klassiker: Wer am weitesten springt, startet als Erster in die Loipe. Alle anderen jagen.', how: '4 s je Punkt' },
  compact: { art: 'final', text: 'Feste Abstände nach dem Springen halten das Feld zusammen. Entschieden wird in der letzten Runde.', how: 'feste Abstände' },
  mass: { art: 'mass', text: 'Zuerst laufen alle gemeinsam los, danach fällt die Entscheidung auf der Schanze.', how: 'erst laufen' },
  gundersen2: { art: 'single', name: 'Zwei Sprünge', text: 'Zwei Wertungssprünge, danach die Verfolgung. Hier haben gute Springer den Vorteil.', how: '4 s je Punkt' },
  prolog: { art: 'prolog', text: 'Einzelstart gegen die Uhr, alle 15 Sekunden einer. Der Sprung entscheidet am Schluss.', how: 'Start alle 15 s' },
  elimination: { art: 'worldcup', text: 'Drei kurze Läufe auf der Stadionrunde. Nach jedem fällt ein Teil des Feldes heraus.', how: '30, 20, 10 Starter' },
  team: { art: 'team', text: 'Vier Athleten einer Nation springen und wechseln sich danach in der Staffel ab.', how: 'Punkte zählen gemeinsam' },
  teamsprint: { art: 'teamsprint', name: 'Teamsprint', text: 'Zwei Athleten, viele Wechsel. Kurze Abschnitte in vollem Tempo auf der Stadionrunde.', how: 'Wechsel jede Runde' },
  mixed: { art: 'mixed', name: 'Mixed', text: 'Zwei Frauen und zwei Männer in einem Team, auf der Schanze und in der Loipe.', how: 'zwei und zwei' },
  jumping: { art: 'jump', text: 'Nur die Schanze: zwei Durchgänge, die besten 30 springen noch einmal.', how: 'Punkte entscheiden' },
  skiing: { art: 'xc', text: 'Nur die Loipe: alle starten gemeinsam, wer zuerst im Ziel ist, gewinnt.', how: 'gemeinsamer Start' },
}
