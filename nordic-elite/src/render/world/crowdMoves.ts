import * as THREE from 'three'

/** What spectators do. Each clip is a loop; the picture of all loops is a texture that the graphics card bends the figures with. */
export const CLIPS = ['pockets', 'folded', 'rub', 'film', 'talk', 'tense', 'dismay', 'clap', 'clapHigh', 'cheer', 'fist', 'jump', 'wave', 'bell', 'hold'] as const
export type Clip = (typeof CLIPS)[number]
type Dir = [out: number, up: number, front: number]
type Arm = [upper: Dir, fore: Dir]
interface Stance { left: Arm; right: Arm; lift: number; crouch: number; lean: number; sway: number; twist: number; nod: number; turn: number; tilt: number; shrug: number }
export type Joints = Record<string, [number, number, number]>

const FRAMES = 16, ROWS = FRAMES + 1, TAU = Math.PI * 2
const BONES = ['hips', 'spine', 'spine2', 'chest', 'neck', 'head', ...['L', 'R'].flatMap((s) => ['clav', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot'].map((b) => b + s))]
const PARENT: Record<string, string> = { spine: 'hips', spine2: 'spine', chest: 'spine2', neck: 'chest', head: 'neck', ...Object.fromEntries(['L', 'R'].flatMap((s) => [['clav', 'chest'], ['arm', 'clav'], ['fore', 'arm'], ['hand', 'fore'], ['thigh', 'hips'], ['shin', 'thigh'], ['foot', 'shin']].map(([b, p]) => [b + s, p === 'chest' || p === 'hips' ? p : p + s]))) }

const POCKET: Arm = [[0.34, -0.93, -0.14], [-0.34, -0.74, 0.58]], REST: Arm = [[0.2, -0.97, 0.03], [0.05, -0.95, 0.3]]
const base = (o: Partial<Stance>): Stance => ({ left: REST, right: REST, lift: 0, crouch: 0, lean: 0.02, sway: 0, twist: 0, nod: 0, turn: 0, tilt: 0, shrug: 0, ...o })
const both = (a: Arm): Pick<Stance, 'left' | 'right'> => ({ left: a, right: a })
const wave = (t: number, k = 1, o = 0) => Math.sin((t * k + o) * TAU)
const half = (t: number, k = 1) => 0.5 - 0.5 * Math.cos(t * k * TAU)

const MOVES: Record<Clip, (t: number) => Stance> = {
  pockets: (t) => base({ ...both(POCKET), sway: 0.022 * wave(t), twist: 0.05 * wave(t, 1, 0.2), turn: 0.22 * wave(t, 1, 0.1), nod: 0.03 * wave(t, 2), shrug: 0.05 + 0.03 * half(t, 2) }),
  folded: (t) => base({ left: [[0.36, -0.88, 0.3], [-0.9, 0.12, 0.42]], right: [[0.36, -0.9, 0.24], [-0.92, 0.02, 0.38]], sway: 0.02 * wave(t), turn: 0.18 * wave(t, 1, 0.3), lean: -0.02, tilt: 0.05 * wave(t, 1, 0.6) }),
  rub: (t) => { const r = 0.09 * wave(t, 4); return base({ left: [[0.24, -0.82, 0.52], [-0.64, 0.42 + r, 0.64]], right: [[0.24, -0.82, 0.52], [-0.64, 0.42 - r, 0.64]], nod: 0.14, shrug: 0.12, crouch: 0.012 * half(t, 2), sway: 0.02 * wave(t) }) },
  film: (t) => base({ left: [[0.26, -0.42, 0.87], [-0.46, 0.78, 0.42]], right: [[0.26, -0.4, 0.88], [-0.44, 0.8, 0.4]], twist: 0.1 * wave(t), nod: -0.03, sway: 0.01 * wave(t, 1, 0.3) }),
  talk: (t) => base({ left: POCKET, right: [[0.3, -0.86, 0.36], [0.02 + 0.3 * wave(t, 2), 0.3 + 0.26 * wave(t, 3, 0.2), 0.86]], twist: 0.16, turn: 0.75 + 0.12 * wave(t, 2), nod: 0.08 * wave(t, 3), sway: 0.02 * wave(t), tilt: 0.07 * wave(t, 1, 0.4) }),
  tense: (t) => base({ ...both([[0.2, -0.72, 0.66], [-0.56, 0.74, 0.36]]), lean: 0.17, nod: -0.05, shrug: 0.2, crouch: 0.02 + 0.014 * half(t, 4), sway: 0.02 * wave(t) }),
  dismay: (t) => base({ ...both([[0.86, 0.36, 0.3], [-0.68, 0.72, -0.06]]), lean: -0.05, nod: 0.1 + 0.05 * wave(t), sway: 0.035 * wave(t), turn: 0.14 * wave(t, 2) }),
  clap: (t) => { const o = half(t), x = -0.66 + 0.5 * o; return base({ left: [[0.22 + 0.1 * o, -0.74, 0.62], [x, 0.44, 0.62]], right: [[0.22 + 0.1 * o, -0.74, 0.62], [x, 0.5, 0.6]], crouch: 0.006 * o, nod: 0.03 * o }) },
  clapHigh: (t) => { const o = half(t), x = -0.4 + 0.5 * o; return base({ ...both([[0.4 + 0.1 * o, 0.8, 0.4], [x, 0.9, 0.14]]), lean: -0.05, nod: -0.08, crouch: 0.02 * o, shrug: 0.3 }) },
  cheer: (t) => { const s = wave(t), b = half(t, 2); return base({ left: [[0.38 + 0.12 * s, 0.9, 0.12], [0.1 + 0.42 * s, 0.94, 0.08]], right: [[0.38 - 0.12 * s, 0.9, 0.12], [0.1 - 0.42 * s, 0.94, 0.08]], crouch: 0.045 * b, sway: 0.05 * s, nod: -0.13, lean: -0.05, shrug: 0.45 }) },
  fist: (t) => { const p = half(t, 2); return base({ left: [[0.42, -0.72, 0.3], [-0.2, 0.55, 0.8]], right: [[0.52 - 0.14 * p, 0.12 + 0.62 * p, 0.5 - 0.2 * p], [-0.12, 0.97, 0.2]], crouch: 0.04 * (1 - p), twist: 0.14 * wave(t, 2), lean: 0.05 - 0.09 * p, nod: -0.06, shrug: 0.2 }) },
  jump: (t) => { const up = Math.max(0, wave(t)), down = Math.max(0, -wave(t)); return base({ ...both([[0.36 - 0.08 * up, 0.9 - 0.35 * down, 0.2 + 0.2 * down], [0.06 + 0.12 * wave(t, 2), 0.96, 0.1 + 0.3 * down]]), lift: 0.2 * up, crouch: 0.11 * down, lean: 0.06 * down - 0.05 * up, nod: -0.1, shrug: 0.4 }) },
  wave: (t) => { const s = wave(t, 2); return base({ right: [[0.32 + 0.1 * s, 0.88, 0.24], [0.52 * s, 0.86, 0.16]], sway: 0.03 * s, nod: -0.08, twist: 0.05 * wave(t), crouch: 0.015 * half(t, 2), shrug: 0.12 }) },
  bell: (t) => { const s = wave(t, 3); return base({ left: POCKET, right: [[0.34, -0.6, 0.7], [-0.04, 0.45 + 0.42 * s, 0.86]], crouch: 0.012 * half(t, 3), nod: 0.04 * s }) },
  hold: (t) => base({ left: POCKET, right: [[0.28, -0.76, 0.56], [-0.06, 0.8 + 0.04 * wave(t), 0.56]], sway: 0.02 * wave(t), turn: 0.15 * wave(t, 1, 0.2) }),
}

const v3 = (d: Dir, side: number) => new THREE.Vector3(d[0] * side, d[1], d[2]).normalize()
const turnOf = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'))
const at = (J: Joints, b: string) => new THREE.Vector3(...J[b]!)
const bend = (J: Joints, bone: string, child: string, to: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(at(J, child).sub(at(J, bone)).normalize(), to)

function arms(J: Joints, s: Stance, chest: THREE.Quaternion, turn: Map<string, THREE.Quaternion>) {
  for (const [side, g, [upper, fore]] of [['L', 1, s.left], ['R', -1, s.right]] as const) {
    turn.set('clav' + side, chest.clone().multiply(turnOf(0, 0, g * s.shrug * 0.6)))
    turn.set('arm' + side, chest.clone().multiply(bend(J, 'arm' + side, 'fore' + side, v3(upper, g)))); turn.set('fore' + side, chest.clone().multiply(bend(J, 'fore' + side, 'hand' + side, v3(fore, g))))
  }
}
/** Knees give way by `crouch` metres while the feet stay below the hips. */
function legs(J: Joints, s: Stance, turn: Map<string, THREE.Quaternion>) {
  for (const [side, g] of [['L', 1], ['R', -1]] as const) {
    const a = at(J, 'thigh' + side).distanceTo(at(J, 'shin' + side)), b = at(J, 'shin' + side).distanceTo(at(J, 'foot' + side)), d = Math.min(a + b - 0.002, a + b - 0.004 - s.crouch - (s.lift ? s.lift * 0.2 : 0)), fa = Math.acos((a * a + d * d - b * b) / (2 * a * d)), fb = Math.acos((b * b + d * d - a * a) / (2 * b * d)), out = 0.045
    turn.set('thigh' + side, bend(J, 'thigh' + side, 'shin' + side, new THREE.Vector3(g * out, -Math.cos(fa), Math.sin(fa)).normalize())); turn.set('shin' + side, bend(J, 'shin' + side, 'foot' + side, new THREE.Vector3(g * out, -Math.cos(fb), -Math.sin(fb)).normalize())); turn.set('foot' + side, turnOf(s.lift ? 0.35 * Math.min(1, s.lift * 8) : 0, g * 0.18, 0))
  }
}
/** Twenty matrices that carry the figure at rest into the stance. */
function matrices(J: Joints, s: Stance): THREE.Matrix4[] {
  const chest = turnOf(s.lean, s.twist, s.sway), turn = new Map<string, THREE.Quaternion>([['hips', turnOf(s.lean * -0.2, s.twist * 0.3, s.sway * -0.3)], ['spine', turnOf(s.lean * 0.4, s.twist * 0.5, s.sway * 0.4)], ['spine2', turnOf(s.lean * 0.7, s.twist * 0.8, s.sway * 0.8)], ['chest', chest], ['neck', chest.clone().multiply(turnOf(s.nod * 0.4 - s.lean * 0.4, s.turn * 0.4, s.tilt * 0.4))], ['head', chest.clone().multiply(turnOf(s.nod - s.lean * 0.7, s.turn, s.tilt))]])
  arms(J, s, chest, turn); legs(J, s, turn)
  const place = new Map<string, THREE.Vector3>(), out: THREE.Matrix4[] = []
  for (const b of BONES) {
    const p = PARENT[b], q = turn.get(b) ?? turn.get(p!)!; turn.set(b, q)
    const o = p ? at(J, b).sub(at(J, p)).applyQuaternion(turn.get(p)!).add(place.get(p)!) : at(J, b).add(new THREE.Vector3(s.sway * -0.6, s.lift - s.crouch, -s.lean * 0.25)); place.set(b, o)
    out.push(new THREE.Matrix4().compose(o.clone().sub(at(J, b).applyQuaternion(q)), q, new THREE.Vector3(1, 1, 1)))
  }
  const sole = Math.min(...['L', 'R'].map((x) => place.get('foot' + x)!.y - J['foot' + x]![1])) - s.lift; if (sole) for (const m of out) m.elements[13]! -= sole
  return out
}

let moves: THREE.DataTexture | null = null
/** All loops for both body shapes: one row per moment, three texels per bone. */
export function moveTexture(rigs: Joints[]): THREE.DataTexture {
  if (moves) return moves
  const width = BONES.length * 3, height = rigs.length * CLIPS.length * ROWS, data = new Uint16Array(width * height * 4); let o = 0
  for (const J of rigs) for (const c of CLIPS) for (let f = 0; f < ROWS; f++) for (const m of matrices(J, MOVES[c]((f % FRAMES) / FRAMES))) for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) data[o++] = THREE.DataUtils.toHalfFloat(m.elements[k * 4 + r]!)
  moves = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType); moves.minFilter = moves.magFilter = THREE.LinearFilter; moves.generateMipmaps = false; moves.needsUpdate = true
  return moves
}
export const clipId = (c: Clip) => CLIPS.indexOf(c)
const f1 = (x: number) => x.toFixed(1)

/** bend_() adds the bones of one loop, moved_() and turned_() carry a point and a direction. */
export const GLSL_BONES = /* glsl */`
  uniform sampler2D tMoves; vec4 mX, mY, mZ;
  void bone_(float b, float v, float w) { float u = b * 3.0 + 0.5; mX += w * texture2D(tMoves, vec2(u / ${f1(BONES.length * 3)}, v)); mY += w * texture2D(tMoves, vec2((u + 1.0) / ${f1(BONES.length * 3)}, v)); mZ += w * texture2D(tMoves, vec2((u + 2.0) / ${f1(BONES.length * 3)}, v)); }
  float loop_(float sex, float clip, float t) { return ((sex * ${f1(CLIPS.length)} + clip) * ${f1(ROWS)} + 0.5 + fract(t) * ${f1(FRAMES)}) / ${f1(2 * CLIPS.length * ROWS)}; }
  void bend_(vec4 bone, float v, float w) { if (w < 0.004) return; float a = bone.z / 255.0; bone_(bone.x, v, w * a); if (a < 0.99) bone_(bone.y, v, w * (1.0 - a)); }
  vec3 moved_(vec3 p) { vec4 q = vec4(p, 1.0); return vec3(dot(mX, q), dot(mY, q), dot(mZ, q)); }
  vec3 turned_(vec3 n) { return vec3(dot(mX.xyz, n), dot(mY.xyz, n), dot(mZ.xyz, n)); }`
