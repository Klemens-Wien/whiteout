import { nationByCode } from '../data/nations.ts'
import { director } from '../game/director.ts'
import { onEvent, type GameEvent } from '../game/events.ts'
import type { Athlete } from '../sim/athlete.ts'
import { fmtNum } from '../sim/trial.ts'
import { game } from '../state/store.ts'

/** Stadium speaker. Uses the German voice of the device, so no recording has to be shipped or licensed. */
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
const germanVoice = () => { const list = synth?.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith('de')) ?? []; return list.find((voice) => voice.localService) ?? list[0] }
export const hasSpeaker = () => germanVoice() !== undefined

const fullName = (a: Athlete) => `${a.first} ${a.last}, ${nationByCode(a.nation).name}`
function speak(text: string) {
  const { master, crowd, speaker } = game().save.settings, voice = germanVoice(), volume = master * crowd
  if (!synth || !voice || !speaker || volume < 0.02 || !text) return
  synth.cancel()
  const words = new SpeechSynthesisUtterance(text); words.voice = voice; words.lang = voice.lang; words.volume = Math.min(1, volume * 1.2); words.rate = 1.02; words.pitch = 0.92
  synth.speak(words)
}

function jumpCall(): string {
  const play = director.jump, session = game().session, comp = session?.comp
  if (!play || !comp || session.phase !== 'jump' || comp.current?.kind !== 'jump') return ''
  const next = comp.jumpOrder()[session.order]
  return next ? `Mit der Startnummer ${next.entry.bib}: ${fullName(next.athlete)}` : ''
}
function scoreCall(): string {
  const score = director.jump?.score
  if (!score || game().session?.ctx.kind === 'lesson') return ''
  return score.crashed ? `Sturz bei ${fmtNum(score.distance)} Metern.` : `${fmtNum(score.distance)} Meter, ${fmtNum(score.total)} Punkte.`
}
function ceremonyCall(): string {
  const comp = game().session?.comp
  if (!comp) return ''
  const names = comp.final.slice(0, 3).map((s) => (s.entry.athletes.length > 1 ? s.entry.name : fullName(s.entry.athletes[0]!)))
  return ['Platz drei', 'Platz zwei', 'Und der Sieg geht an'].map((place, i) => (names[2 - i] ? `${place}: ${names[2 - i]}.` : '')).join(' ')
}

function announce(event: GameEvent, value = 0) {
  switch (event) {
    case 'green': speak(jumpCall()); break
    case 'score': speak(scoreCall()); break
    case 'finish': if (game().session?.comp) speak(`Im Ziel auf Platz ${value}: ${director.race?.me?.athlete.last ?? ''}`); break
    case 'ceremony': speak(ceremonyCall()); break
  }
}
export function startSpeaker() {
  if (!synth) return
  synth.getVoices(); onEvent(announce)
  document.addEventListener('visibilitychange', () => { if (document.hidden) synth.cancel() })
}
export const hushSpeaker = () => synth?.cancel()
