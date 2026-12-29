import type { Room } from './room.ts'

export interface Air { /** Wind at the ear in m/s, with its gusts. */ wind: number; trees: number; flags: number; snowfall: number; /** Edges that scrape over the snow, 0..1. */ scrape: number; level: number }
type Voice = 'rush' | 'howl' | 'trees' | 'flags' | 'flakes' | 'scrape'
const TONE: Record<Voice, [type: BiquadFilterType, hz: number, q: number]> = { rush: ['lowpass', 320, 0.4], howl: ['bandpass', 520, 6], trees: ['bandpass', 2900, 0.45], flags: ['bandpass', 760, 0.8], flakes: ['highpass', 6200, 0.3], scrape: ['bandpass', 2300, 0.7] }

const SEAM = 4000

/** Wind, trees, flags and snow, made on the spot from noise, so that they follow the same gusts that bend the trees and carry the jumper. */
export class WeatherSound {
  private voices: Record<Voice, { tone: BiquadFilterNode; gain: GainNode }>
  private ctx: AudioContext
  private claps: AudioBuffer
  private room: Room
  constructor(room: Room) {
    const { ctx } = room; this.ctx = ctx; this.room = room; const noise = this.noise(5.3)
    this.voices = Object.fromEntries((Object.keys(TONE) as Voice[]).map((k, i) => {
      const [type, hz, q] = TONE[k], src = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), gain = ctx.createGain(); src.buffer = noise; src.loop = true; src.loopEnd = noise.duration - SEAM / ctx.sampleRate; src.playbackRate.value = 1 - i * 0.03; tone.type = type; tone.frequency.value = hz; tone.Q.value = q; gain.gain.value = 0
      src.connect(tone).connect(gain).connect(room.bus[k === 'scrape' ? 'sfx' : 'dry']); src.start(0, i * 0.7); return [k, { tone, gain }]
    })) as WeatherSound['voices']
    this.flutter(); this.claps = this.hands()
  }
  private noise(seconds: number): AudioBuffer {
    const n = Math.floor(this.ctx.sampleRate * seconds), b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0), fade = SEAM; let a = 0, c = 0
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = 0.985 * a + 0.15 * w; c = 0.86 * c + 0.3 * w; d[i] = 0.32 * a + 0.34 * c + 0.3 * w }
    for (let i = 0; i < fade; i++) { const k = i / fade; d[i] = d[i]! * k + d[n - fade + i]! * (1 - k) }
    return b
  }
  /** Cloth slaps: the flag voice is chopped by two uneven waves. */
  private flutter() { for (const [hz, much] of [[7.3, 0.5], [11.9, 0.35]] as const) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = hz; g.gain.value = 0; o.connect(g).connect(this.voices.flags.gain.gain); o.start(); this.slaps.push([g, much]) } }
  private slaps: [GainNode, number][] = []
  /** Many mittens meeting almost at once. */
  private hands(): AudioBuffer {
    const r = this.ctx.sampleRate, n = Math.floor(r * 0.22), b = this.ctx.createBuffer(2, n, r)
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let k = 0; k < 70; k++) { const at = Math.floor((0.03 + 0.045 * (Math.random() + Math.random() + Math.random()) / 1.5) * r), tone = 700 + Math.random() * 1100, much = 0.05 + Math.random() * 0.06; for (let i = 0; i < 700 && at + i < n; i++) d[at + i]! += much * Math.exp(-i / 130) * (Math.random() * 1.2 - 0.6 + Math.sin((i * tone * 6.283) / r) * 0.5) } }
    return b
  }
  clap(level: number) { if (level < 0.01) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.claps; s.playbackRate.value = 0.94 + Math.random() * 0.12; g.gain.value = level; s.connect(g).connect(this.room.bus.crowd); s.start() }
  update({ wind, trees, flags, snowfall, scrape, level }: Air) {
    const t = this.ctx.currentTime, w = Math.min(1.5, wind / 3.8), put = (k: Voice, vol: number, hz: number, slow = 0.22) => { const v = this.voices[k]; v.gain.gain.setTargetAtTime(vol * level, t, slow); v.tone.frequency.setTargetAtTime(hz, t, slow) }, slap = 0.10 * flags * Math.min(1, w * w * 1.6)
    put('rush', 0.10 + 0.55 * w * w, 190 + 420 * w); put('howl', 0.16 * Math.max(0, w - 0.35) ** 1.5, 380 + 330 * w, 0.4); put('trees', 0.02 * trees + 0.26 * trees * w ** 1.6, 2100 + 1500 * w, 0.35)
    put('flags', slap, 620 + 420 * w); for (const [g, much] of this.slaps) g.gain.setTargetAtTime(slap * much * level, t, 0.2)
    put('flakes', 0.012 * snowfall * (1 + w), 6200); put('scrape', 0.42 * scrape, 1700 + 1500 * scrape, 0.05)
  }
}
