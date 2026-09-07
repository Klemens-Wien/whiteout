import type { InputState, RiderState, Settings } from '../systems/types'

type SoundGraph = {
  context: AudioContext; effects: GainNode; music: GainNode;
  wind: GainNode; filter: BiquadFilterNode; noise: AudioBuffer;
}

let graph: SoundGraph | null = null
let lastEvent = -1
let beat = 0
let nextBeat = 0
let finishTimer: ReturnType<typeof setTimeout> | undefined

function makeNoise(context: AudioContext) {
  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const samples = noise.getChannelData(0)
  let previous = 0
  for (let i = 0; i < samples.length; i++) {
    previous = (previous + (Math.random() * 2 - 1) * 0.2) / 1.15
    samples[i] = previous
  }
  return noise
}

function createGraph(): SoundGraph {
  const context = new AudioContext()
  const effects = context.createGain()
  const music = context.createGain()
  const wind = context.createGain()
  const filter = context.createBiquadFilter()
  const noise = makeNoise(context)
  const source = context.createBufferSource()
  source.buffer = noise
  source.loop = true
  filter.type = 'lowpass'
  filter.frequency.value = 500
  wind.gain.value = 0
  source.connect(filter).connect(wind).connect(effects).connect(context.destination)
  music.connect(context.destination)
  source.start()
  return { context, effects, music, wind, filter, noise }
}

function tone(options: { frequency: number; duration: number; volume: number; type?: OscillatorType; slide?: number; at?: number; musical?: boolean }) {
  if (!graph) return
  const { context } = graph
  const at = options.at ?? context.currentTime
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = options.type ?? 'sine'
  oscillator.frequency.setValueAtTime(options.frequency, at)
  oscillator.frequency.exponentialRampToValueAtTime(options.slide ?? options.frequency, at + options.duration)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(options.volume, at + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + options.duration)
  oscillator.connect(gain).connect(options.musical ? graph.music : graph.effects)
  oscillator.start(at)
  oscillator.stop(at + options.duration + 0.02)
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
}

function noiseHit(duration: number, volume: number, at: number, musical = false) {
  if (!graph) return
  const source = graph.context.createBufferSource()
  const gain = graph.context.createGain()
  const filter = graph.context.createBiquadFilter()
  source.buffer = graph.noise
  filter.type = 'highpass'
  filter.frequency.value = musical ? 1800 : 200
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration)
  source.connect(filter).connect(gain).connect(musical ? graph.music : graph.effects)
  source.start(at)
  source.stop(at + duration)
  source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect() }
}

function musicBeat(at: number) {
  const bass = [55, 55, 65.406, 73.416][Math.floor(beat / 16) % 4]
  if (beat % 4 === 0) tone({ frequency: 130, slide: 35, duration: 0.22, volume: 0.4, musical: true, at })
  if (beat % 8 === 4) noiseHit(0.14, 0.38, at, true)
  noiseHit(beat % 4 === 2 ? 0.09 : 0.025, 0.1, at, true)
  if (beat % 2 === 0) tone({ frequency: bass, duration: 0.2, volume: 0.12, type: 'triangle', musical: true, at })
  const interval = [0, 7, 12, 7, 3, 7, 15, 12][beat % 8]
  tone({ frequency: bass * 4 * 2 ** (interval / 12), duration: 0.18, volume: 0.026, type: 'triangle', musical: true, at })
  beat += 1
}

function playEvent(rider: RiderState) {
  if (!graph || rider.lastEvent.id === lastEvent) return
  lastEvent = rider.lastEvent.id
  const kind = rider.lastEvent.kind
  if (kind === 'jump') tone({ frequency: 170, slide: 480, duration: 0.13, volume: 0.07 })
  if (kind === 'land') {
    noiseHit(0.22, 0.45, graph.context.currentTime)
    if (rider.lastEvent.points > 0) tone({ frequency: 520, slide: 1040, duration: 0.15, volume: 0.09, type: 'triangle' })
  }
  if (kind === 'trick') tone({ frequency: 660, slide: 880, duration: 0.11, volume: 0.065, type: 'triangle' })
  if (kind === 'crash') {
    noiseHit(0.7, 0.9, graph.context.currentTime)
    tone({ frequency: 150, slide: 35, duration: 0.6, volume: 0.22, type: 'sawtooth' })
  }
  if (kind === 'finish') [523, 659, 784, 1047].forEach((frequency, index) =>
    tone({ frequency, duration: 0.45, volume: 0.14, at: graph!.context.currentTime + index * 0.12, type: 'triangle' }),
  )
}

export const gameAudio = {
  start(settings: Settings) {
    if (typeof AudioContext === 'undefined') return
    clearTimeout(finishTimer)
    try {
      graph ??= createGraph()
      void graph.context.resume()
      nextBeat = graph.context.currentTime + 0.05
      lastEvent = -1
      this.settings(settings)
    } catch {
      graph = null
    }
  },
  settings(settings: Settings) {
    if (!graph) return
    graph.effects.gain.setTargetAtTime(settings.sound, graph.context.currentTime, 0.04)
    graph.music.gain.setTargetAtTime(settings.music, graph.context.currentTime, 0.04)
  },
  update(rider: RiderState, input: InputState) {
    if (!graph || graph.context.state !== 'running') return
    const now = graph.context.currentTime
    const wind = rider.crashTimer > 0 ? 0.07 : rider.speed / 150 + (rider.grounded ? Math.abs(input.steer) * 0.11 : 0)
    graph.wind.gain.setTargetAtTime(wind, now, 0.12)
    graph.filter.frequency.setTargetAtTime(350 + rider.speed * 20 + (input.boost ? 600 : 0), now, 0.1)
    if (nextBeat < now - 0.5) nextBeat = now
    while (nextBeat < now + 0.12) { musicBeat(nextBeat); nextBeat += 60 / 132 / 4 }
    playEvent(rider)
  },
  pause() {
    if (!graph) return
    graph.wind.gain.setTargetAtTime(0, graph.context.currentTime, 0.04)
    void graph.context.suspend()
  },
  finish() {
    if (!graph) return
    graph.wind.gain.setTargetAtTime(0, graph.context.currentTime, 0.2)
    finishTimer = setTimeout(() => { if (graph) void graph.context.suspend() }, 1100)
  },
  dispose() {
    clearTimeout(finishTimer)
    if (graph) void graph.context.close()
    graph = null
  },
}
