import { Howl, Howler } from 'howler'
import { onEvent, type GameEvent } from '../game/events.ts'
import { director } from '../game/director.ts'
import { BEAT, feeling } from '../render/world/crowdMood.ts'
import { clamp, lerp } from '../sim/math.ts'
import { game } from '../state/store.ts'
import { makeRoom, type BusName, type Room } from './room.ts'
import { listen, passing, type Ear } from './scene.ts'
import { WeatherSound } from './weatherSound.ts'
import sprites from './sprites.json'

/** Situational sound. Every file is synthesised by tools/audio.py. Loops are mixed from the state of the running scene. */
type Bus = 'music' | 'sfx' | 'crowd'
type Shot = keyof typeof sprites
/** Loop lengths in ms; files carry 200 ms of wrapped material on both sides, so MP3 padding cannot open a gap. */
const LOOPS: Record<string, [Bus, number]> = { wind: ['sfx', 11000], air: ['sfx', 9000], inrun: ['sfx', 5000], glide: ['sfx', 7000], crowd: ['crowd', 13000], cheer: ['crowd', 11000], heia: ['crowd', 7360], menu: ['music', 73043.48] }
const url = (f: string) => `${import.meta.env.BASE_URL}audio/${f}`
class Loop {
  private path: BusName; private h: Howl; private id = 0; private vol = 0; private rate = 1; private quiet = 0; bus: Bus
  constructor(name: string) { const [bus, ms] = LOOPS[name]!; this.bus = bus; this.path = bus === 'crowd' ? 'crowd' : name === 'glide' ? 'snow' : 'dry'; this.h = new Howl({ src: [url(`${name}.mp3`)], sprite: { l: [200, ms, true] }, volume: 0 }) }
  /** Moves towards the wanted volume; silent loops stop, which keeps the phone cool. */
  set(vol: number, rate: number, dt: number, speed = 6) {
    this.vol += (vol - this.vol) * (1 - Math.exp(-speed * dt)); this.rate += (rate - this.rate) * (1 - Math.exp(-8 * dt)); if (this.h.state() !== 'loaded') return
    if (this.vol < 0.004) { this.quiet += dt; if (this.id && this.quiet > 0.4) { this.h.stop(this.id); this.id = 0 } return } this.quiet = 0
    if (!this.id) { this.id = this.h.play('l'); if (this.bus !== 'music') { this.h.seek(0.2 + Math.random() * 2, this.id); if (room) room.route(this.h, this.id, room.bus[this.path]) } }
    this.h.volume(clamp(this.vol, 0, 1), this.id); if (this.bus !== 'music') this.h.rate(clamp(this.rate, 0.5, 2), this.id)
  }
}
let room: Room | null = null, weather: WeatherSound | null = null, clapped = 0
const pushes = new Map<string, number>()
let loops: Record<string, Loop> | null = null, sfx: Howl, voices: Record<'roar' | 'hurra' | 'ooh', Howl>, fanfare: Howl, fanfareOn = 0, breath = 0, alt = 0, inhale = false
const S = () => game().save.settings
const gain = (b: Bus) => { const s = S(); return s.master * (b === 'music' ? s.music : b === 'crowd' ? s.crowd : s.sfx) }
function shot(k: Shot, vol = 1, rate = 1, path: AudioNode | undefined = room?.bus[k.startsWith('breath') || k === 'click' || k === 'tick' || k === 'beep' ? 'dry' : 'sfx']) { if (!loops || sfx.state() !== 'loaded') return; const v = vol * gain('sfx'); if (v < 0.01) return; const id = sfx.play(k); if (path) room!.route(sfx, id, path); sfx.volume(clamp(v, 0, 1), id); sfx.rate(rate, id) }
function voice(k: 'roar' | 'hurra' | 'ooh', vol: number) { if (!loops) return; const v = vol * gain('crowd'); if (v < 0.01) return; const h = voices[k], id = h.play(); if (room) room.route(h, id, room.bus.crowd); h.volume(clamp(v, 0, 1), id); h.rate(0.96 + Math.random() * 0.08, id) }
const three = (k: 'pole' | 'stroke') => `${k}${(alt = (alt + 1) % 3)}` as Shot, vary = () => 0.94 + Math.random() * 0.12

function on(e: GameEvent, v = 0) {
  switch (e) {
    case 'click': shot('click', 0.5); break
    case 'green': shot('green', 0.5); break
    case 'start': shot('start', 0.8); break
    case 'edge': shot('takeoff', 0.95); break
    case 'land': { const p = director.jump; shot(p?.hud.mode === 'telemark' && !p.state.crashed ? 'soft' : 'land', clamp(0.45 + v * 0.12, 0.4, 1)); if (p && !p.state.crashed) voice(p.state.distance > p.setup.env.hill.spec.k ? 'roar' : 'hurra', p.state.distance > p.setup.env.hill.spec.k * 0.93 ? 0.9 : 0.45); break }
    case 'crash': shot('crash', 0.95); voice('ooh', 0.9); break
    case 'fall': shot('crash', 0.8, 1.1); voice('ooh', 0.5); break
    case 'score': shot('score', 0.4); break
    case 'beat': shot('beep', 0.5); break
    case 'gun': shot('gun', 0.9); voice('hurra', 0.7); break
    case 'pole': shot(three('pole'), 0.3, vary() * 0.9); break
    case 'hasty': shot('tick', 0.3, 0.55); break
    case 'perfect': shot(three('pole'), 0.55, vary()); shot('tick', 0.12, 1 + Math.min(12, v) * 0.018); break
    case 'stroke': shot(three('stroke'), 0.26 + clamp(v / 40, 0, 0.2), vary()); break
    case 'split': shot('split', 0.35); break
    case 'spent': shot('tick', 0.4, 0.4); break
    case 'overtake': voice('hurra', 0.25); break
    case 'finish': voice('roar', v <= 3 ? 1 : v <= 10 ? 0.7 : 0.45); break
    case 'ceremony': if (loops) { fanfare.stop(); fanfare.volume(gain('music') * 0.95); fanfare.play(); fanfareOn = 1; voice('roar', 0.8) } break
  }
}
/** Wanted loop levels for the current situation: [volume, playback rate]. */
export function mixFor(): Record<string, [number, number]> {
  const m: Record<string, [number, number]> = { wind: [0.1, 1], air: [0, 1], inrun: [0, 1], glide: [0, 1], crowd: [0.12, 1], cheer: [0, 1], heia: [0, 1], menu: [0, 1] }
  const g = game(), j = director.jump, r = director.race, ex = feeling.excite.value
  if (g.loading) return { ...m, wind: [0, 1], crowd: [0, 1], menu: [0.5, 1] }
  if (!director.play) { const podium = g.session?.phase === 'podium', event = g.screen === 'event'; m.menu = [podium || fanfareOn ? 0 : event ? 0.28 : 0.6, 1]; m.crowd = [podium ? 0.5 : event ? 0.3 : 0.12, 1]; m.cheer = [podium ? 0.4 : 0, 1]; return m }
  if (j) {
    const h = j.hud, v = h.speed / 3.6, s = j.state, down = h.phase === 'outrun' || h.phase === 'done' || h.stage === 'landed', gust = clamp(Math.hypot(h.wind, h.cross) / 4, 0, 1)
    m.wind = [0.14 + gust * 0.4, 0.92 + gust * 0.3]; const q = clamp(v / 27, 0, 1.15)
    if (h.phase === 'inrun' && h.stage === 'run') { m.inrun = [0.1 + 0.6 * q, 0.6 + 0.75 * q]; m.air = [0.6 * q ** 2, 0.75 + 0.35 * q] }
    if (h.phase === 'flight') { const open = clamp((Math.abs(s.p) + Math.abs(s.r)) * 0.5, 0, 0.3); m.air = [0.62 + 0.3 * q + open, 0.95 + 0.25 * q + open]; m.wind = [0.4, 1.1] }
    if (h.phase === 'outrun' && !s.crashed) { m.glide = [0.7 * clamp(v / 18, 0, 1), 0.75 + 0.4 * clamp(v / 25, 0, 1)]; m.air = [0.35 * clamp(v / 27, 0, 1), 0.85] }
    m.crowd = [down ? 0.4 : h.phase === 'flight' ? 0.34 : 0.2, 1]; m.cheer = [h.phase === 'flight' ? 0.16 : down ? clamp(ex, 0, 1) * 0.8 : h.stage === 'ready' ? 0.08 : 0, 1]
  }
  if (r) {
    const h = r.hud, t = r.target, L = r.course.length, v = h.speed / 3.6, q = clamp(v / 14, 0, 1.3), pos = ((t.dist + 250) % L) - 250, stadium = clamp(1 - (Math.abs(pos) - 90) / 160, 0, 1), climb = clamp((h.grade - 0.05) * 14, 0, 1), run = h.stage === 'run'
    m.wind = [0.1 + 0.1 * q, 1]; m.air = [0.5 * clamp((v - 6) / 12, 0, 1) ** 1.4, 0.75 + 0.3 * q]; m.glide = [run ? 0.12 + 0.42 * clamp(v / 12, 0, 1) : 0, 0.72 + 0.35 * q]
    m.crowd = [0.08 + 0.42 * stadium, 1]; m.cheer = [stadium * (h.stage === 'finish' ? 0.75 : run ? 0.5 : 0.25), 1]; m.heia = [run ? climb * (1 - stadium) * 0.6 : 0, 0.98 + 0.05 * clamp(ex, 0, 1)]
  }
  if (director.play.paused) for (const k in m) m[k]![0] *= k === 'wind' ? 0.3 : 0
  return m
}
/** Fits the levels to the place of the camera and drives wind, trees, flags and echo. */
function surround(m: Record<string, [number, number]>): Ear | null {
  const live = !!director.play && !game().loading, ear = room && weather && listen(live && !director.play!.paused ? gain('sfx') : live ? gain('sfx') * 0.3 : gain('sfx') * 0.25); if (!ear || !room || !weather) return null
  room.enter(ear.room, ear.echo); room.hear(ear); weather.update(ear.air); m.wind![0] *= 0.45
  if (live) { const close = 0.35 + 0.65 * ear.near; m.crowd![0] *= close; m.cheer![0] *= close }
  return ear
}
/** The clapping that carries an athlete down the track, on the beat of the mittens in the picture. */
function together(ear: Ear) {
  const n = Math.floor(feeling.time.value * BEAT); if (n === clapped) return; clapped = n
  const { rhythm, excite, tense } = feeling, much = clamp(rhythm.value * 1.3 - 0.15, 0, 1) * clamp(excite.value * 2.4 - 0.25, 0, 1) * (1 - tense.value * 0.5); if (!director.play?.paused) weather!.clap(much * (0.3 + 0.7 * ear.near) * gain('crowd') * 0.9)
}
function frame(dt: number) {
  if (!loops) return; const m = mixFor(), ear = surround(m); for (const k in loops) { const l = loops[k]!; l.set(m[k]![0] * gain(l.bus), m[k]![1], dt, k === 'menu' ? 1.6 : 6) }
  if (ear && (director.jump || director.race)) { together(ear); for (const p of passing(pushes)) shot(three('stroke'), p.vol, vary(), room!.side(p.pan)) }
  if (fanfareOn) { if (game().session?.phase !== 'podium') { fanfareOn = 0; fanfare.fade(fanfare.volume() as number, 0, 600); setTimeout(() => fanfare.stop(), 650) } else if (!fanfare.playing() && fanfare.state() === 'loaded') fanfareOn = 0 }
  // breathing follows the effort; it is loudest when the reserve runs low
  const r = director.race, me = r?.hud.me; if (r && me && !r.paused && r.hud.stage === 'run' && me.started && !me.finished) { const e = clamp(1.05 - r.hud.reserve, 0, 1); breath += dt * lerp(0.9, 1.75, e); if (breath >= 1) { breath -= 1; inhale = !inhale; shot(inhale ? 'breath0' : 'breath1', 0.08 + 0.3 * e, 0.95 + 0.1 * e) } }
}
let started = false
/** Browsers only allow sound after a tap, so nothing is loaded before the first one. */
export function startAudio() {
  if (started) return; started = true
  const boot = () => {
    if (loops) return; for (const e of EV) removeEventListener(e, boot, true); Howler.autoSuspend = true
    loops = Object.fromEntries(Object.keys(LOOPS).map((k) => [k, new Loop(k)])); sfx = new Howl({ src: [url('sfx.wav')], sprite: Object.fromEntries(Object.entries(sprites).map(([k, v]) => [k, v as [number, number]])), pool: 12 })
    room = makeRoom(); weather = room && new WeatherSound(room)
    const one = (f: string) => new Howl({ src: [url(`${f}.mp3`)] }); voices = { roar: one('roar'), hurra: one('hurra'), ooh: one('ooh') }; fanfare = one('ceremony'); fanfareOn = 0
  }
  const EV = ['pointerup', 'keydown', 'touchend'] as const; for (const e of EV) addEventListener(e, boot, true)
  onEvent(on); director.onFrame(frame); document.addEventListener('visibilitychange', () => Howler.mute(document.hidden))
}
