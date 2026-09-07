export type MapId = 'alpine' | 'bluehour' | 'blackdiamond' | 'infinite'
export type Phase = 'menu' | 'playing' | 'paused' | 'finished'
export type FeatureKind = 'ramp' | 'rail' | 'halfpipe'
export type CourseFeature = { id: string; kind: FeatureKind; x: number; z: number; width: number; length: number; height: number }
export type Obstacle = { id: string; kind: 'tree' | 'rock'; x: number; z: number; radius: number; scale: number }
export type Course = { id: MapId; name: string; subtitle: string; description: string; tag: string; length: number; slope: number; seed: number; sky: string; fog: string; snow: string; accent: string; sun: string; targets: [number, number, number] }
export type InputState = { steer: number; tuck: boolean; brake: boolean; jump: boolean; jumpReleased: boolean; boost: boolean; spin: number; flip: number; grab: number; cork: boolean }
export type RideEvent = { id: number; kind: 'jump' | 'land' | 'crash' | 'trick' | 'finish' | 'grind'; text: string; points: number }
export type RiderState = {
  x: number; y: number; z: number; vx: number; vy: number; speed: number; heading: number;
  grounded: boolean; charge: number; spin: number; flip: number; grab: number; cork: number;
  airTime: number; grind: number; crashTimer: number; invulnerable: number; boost: number;
  score: number; pending: number; multiplier: number; comboTimer: number; trickText: string;
  distance: number; elapsed: number; bestCombo: number; totalTricks: number; wipeouts: number;
  lastFeature: string; airSpins: number; airFlips: number; grabs: number; lastEvent: RideEvent;
}
export type Settings = { music: number; sound: number; quality: 'high' | 'performance'; reducedMotion: boolean; assist: boolean }
export type RecordEntry = { score: number; distance: number; bestCombo: number; time: number; medal: number }
export type Records = Partial<Record<MapId, RecordEntry>>
export type GameSnapshot = { phase: Phase; map: MapId; seed: number; rider: RiderState; settings: Settings; records: Records; revision: number }
