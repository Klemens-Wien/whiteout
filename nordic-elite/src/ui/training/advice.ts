import type { JumpReview } from '../../sim/coach.ts'
import type { JumpScore } from '../../sim/judge.ts'
import { fmtNum } from '../../sim/trial.ts'

export interface Verdict { name: string; lost: number; text: string }
const hundredths = (t: number) => `${fmtNum(Math.abs(t), 2)} s`
/** Limits below which nothing needs to be said: half a judge's mark or half a metre. */
const FINE = { crouch: 0.94, timing: 0.025, lean: 0.12, sway: 0.12, landing: 0.12 }

const inrun = (r: JumpReview): string => r.crouch < FINE.crouch ? `Nur ${Math.round(r.crouch * 100)} % der Zeit tief in der Hocke, ${fmtNum(r.speedLost)} km/h verschenkt.`
  : r.lost.inrun >= 1 && r.speedLost > 0.2 ? `Unruhig auf den Skiern, ${fmtNum(r.speedLost)} km/h langsamer.` : `${fmtNum(r.speed)} km/h am Tisch, sauber.`
const takeoff = (r: JumpReview): string => Math.abs(r.timing) <= FINE.timing ? 'Genau auf der Kante.' : `${hundredths(r.timing)} zu ${r.timing > 0 ? 'früh' : 'spät'}.`
function flight(r: JumpReview): string {
  if (r.sway > FINE.sway) return 'Seitlich unruhig. Lenke kleiner und früher.'
  if (Math.abs(r.lean) > FINE.lean) return r.lean > 0 ? 'Zu viel Vorlage.' : 'Zu viel Rücklage. Schieb dich weiter über die Ski.'
  return 'Ruhig und lang gezogen.'
}
function landing(r: JumpReview, score: JumpScore): string {
  if (score.crashed) return Number.isNaN(r.landing) ? 'Landung nicht gesetzt: Sturz.' : 'Gestürzt.'
  if (Number.isNaN(r.landing)) return 'Landung nicht gesetzt.'
  if (score.telemark && Math.abs(r.landing) <= FINE.landing) return 'Telemark im richtigen Moment.'
  if (Math.abs(r.landing) <= FINE.landing) return 'Rechtzeitig, aber ohne Telemark.'
  return `${hundredths(r.landing)} zu ${r.landing > 0 ? 'früh' : 'spät'} gesetzt${score.telemark ? '' : ', kein Telemark'}.`
}
/** One line per part of the jump, in the order of the jump. */
export function verdicts(r: JumpReview, score: JumpScore): Verdict[] {
  return [{ name: 'Anlauf', lost: r.lost.inrun, text: inrun(r) }, { name: 'Absprung', lost: r.lost.takeoff, text: takeoff(r) }, { name: 'Flug', lost: r.lost.flight, text: flight(r) }, { name: 'Landung', lost: r.lost.landing, text: landing(r, score) }]
}
const FOCUS_OF: Record<string, string> = { Anlauf: 'Übe den ganzen Sprung und bleib bis zum Tisch tief.', Absprung: 'Übe nur den Absprung.', Flug: 'Übe nur den Flug.', Landung: 'Übe nur die Landung.' }
/** The part that cost most, or null when nothing stands out. */
export function hint(list: Verdict[], score: JumpScore): string | null {
  const worst = list.reduce((a, b) => (b.lost > a.lost ? b : a))
  if (score.crashed || (!score.telemark && worst.lost < 3)) return FOCUS_OF.Landung!
  return worst.lost >= 1.5 ? FOCUS_OF[worst.name]! : null
}
