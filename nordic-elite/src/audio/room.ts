import { Howler, type Howl } from 'howler'
import { clamp } from '../sim/math.ts'

export type RoomKind = 'open' | 'stadium' | 'forest' | 'hill'
export type BusName = 'sfx' | 'crowd' | 'snow' | 'dry'
/** Seconds of echo, share that comes back, late reflections in seconds with their strength, and how dull the echo is (Hz). */
const ROOMS: Record<RoomKind, { tail: number; wet: number; walls: [number, number][]; dull: number }> = {
  open: { tail: 0.5, wet: 0.03, walls: [], dull: 2600 }, stadium: { tail: 1.5, wet: 0.2, walls: [[0.028, 0.5], [0.061, 0.42], [0.094, 0.3], [0.17, 0.22]], dull: 3800 },
  forest: { tail: 1.1, wet: 0.1, walls: [[0.045, 0.2], [0.11, 0.16]], dull: 1900 }, hill: { tail: 2.1, wet: 0.17, walls: [[0.12, 0.3], [0.31, 0.26], [0.52, 0.14]], dull: 2700 },
}
interface Sounding { _soundById(id: number): { _node?: AudioNode; routed?: AudioNode } | null }

/** Echo made of noise that dies away, with a few single walls in front. */
function echo(ctx: BaseAudioContext, kind: RoomKind): AudioBuffer {
  const { tail, walls, dull } = ROOMS[kind], n = Math.ceil(ctx.sampleRate * tail), b = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let low = 0
    for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate, k = 1 - Math.exp((-2 * Math.PI * dull * Math.exp((-1.6 * t) / tail)) / ctx.sampleRate); low += ((Math.random() * 2 - 1) - low) * k; d[i] = low * Math.exp((-6.9 * t) / tail) * Math.min(1, t / 0.012) }
    for (const [at, much] of walls) { const s = Math.floor((at + c * 0.004) * ctx.sampleRate); for (let i = 0; i < 90 && s + i < n; i++) d[s + i]! += much * Math.exp(-i / 22) * (i % 2 ? -0.6 : 1) }
  }
  return b
}

/** Where sounds go on their way out: a dry path, an echo that fits the place, and air that swallows the high notes. */
export class Room {
  readonly ctx: AudioContext
  readonly bus: Record<BusName, AudioNode>
  private filters: Record<'crowd' | 'snow', BiquadFilterNode>
  private pan: StereoPannerNode
  private sides: StereoPannerNode[]
  private wet: GainNode; private fold: ConvolverNode; private kind: RoomKind | null = null; private buffers = new Map<RoomKind, AudioBuffer>(); private next = 0
  constructor(ctx: AudioContext, out: AudioNode) {
    this.ctx = ctx; const gain = (v: number) => { const g = ctx.createGain(); g.gain.value = v; return g }, low = (f: number) => { const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = f; q.Q.value = 0.3; return q }
    this.wet = gain(0); this.fold = ctx.createConvolver(); this.fold.connect(this.wet).connect(out)
    const send = (n: AudioNode) => { n.connect(out); n.connect(this.fold); return n }
    this.filters = { crowd: low(15000), snow: low(9000) }; this.pan = ctx.createStereoPanner(); this.pan.connect(this.filters.crowd); send(this.filters.crowd); send(this.filters.snow); const sfx = send(gain(1)), dry = gain(1); dry.connect(out)
    this.sides = [0, 1, 2, 3].map(() => { const p = ctx.createStereoPanner(); p.connect(sfx); return p }); this.bus = { sfx, crowd: this.pan, snow: this.filters.snow, dry }
  }
  /** Sends a playing sound of a Howl through one of the paths. */
  route(h: Howl, id: number, to: AudioNode) {
    const s = (h as unknown as Sounding)._soundById(id); if (!s?._node?.connect || s.routed === to) return
    s._node.disconnect(); s._node.connect(to); s.routed = to
  }
  /** A path from the left (-1) or right (1). */
  side(pan: number): AudioNode { const p = this.sides[(this.next = (this.next + 1) % this.sides.length)]!; p.pan.value = clamp(pan, -1, 1); return p }
  /** Crowd from its real direction; snowfall and distance take the high notes away. */
  hear(o: { pan: number; crowdHz: number; snowHz: number }) { const t = this.ctx.currentTime; this.pan.pan.setTargetAtTime(clamp(o.pan, -0.85, 0.85), t, 0.25); this.filters.crowd.frequency.setTargetAtTime(o.crowdHz, t, 0.3); this.filters.snow.frequency.setTargetAtTime(o.snowHz, t, 0.2) }
  /** Changes the place. `much` scales the echo: cold still nights carry it, falling snow eats it. */
  enter(kind: RoomKind, much: number) {
    const t = this.ctx.currentTime
    if (kind !== this.kind) { this.kind = kind; let b = this.buffers.get(kind); if (!b) this.buffers.set(kind, (b = echo(this.ctx, kind))); this.wet.gain.cancelScheduledValues(t); this.wet.gain.setValueAtTime(0, t); this.fold.buffer = b }
    this.wet.gain.setTargetAtTime(ROOMS[kind].wet * much, t, 0.4)
  }
}
export const makeRoom = () => (Howler.usingWebAudio && Howler.ctx ? new Room(Howler.ctx, (Howler as unknown as { masterGain: GainNode }).masterGain) : null)
