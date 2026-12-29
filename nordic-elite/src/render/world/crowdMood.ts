import * as THREE from 'three'
import { bounce } from '../athlete/materials.ts'
import { crowdState } from './crowd.ts'
import { GLSL_BONES, clipId, type Clip } from './crowdMoves.ts'

/** What the spectators feel. `hot` is a place that thrills everyone around it (x, z, radius, strength), `look` is where eyes go, `rhythm` is the share that claps to one beat. */
export const feeling = { excite: crowdState.excite, time: crowdState.time, tense: { value: 0 }, dismay: { value: 0 }, rhythm: { value: 0 }, hot: { value: new THREE.Vector4(0, 0, 30, 0) }, look: { value: new THREE.Vector3(0, 1.5, 0) } }
export const moodUniforms = () => ({ uEx: feeling.excite, uT: feeling.time, uTense: feeling.tense, uDismay: feeling.dismay, uRhythm: feeling.rhythm, uHot: feeling.hot, uLook: feeling.look, uBounce: bounce })
export interface Feeling { excite: number; tense?: number; dismay?: number; rhythm?: number; hot?: number; radius?: number; /** How fast the mood turns, per second. */ pace?: number }
/** Leads the mood of the stands towards `to`, with everyone watching `at`. */
export function feel(to: Feeling, at: { x: number; y: number; z: number }, dt: number) {
  const { hot, look } = feeling, pace = to.pace ?? 1.5, set = (v: { value: number }, x: number, k = pace) => { v.value = THREE.MathUtils.damp(v.value, x, k, dt) }
  set(feeling.excite, to.excite); set(feeling.tense, to.tense ?? 0, 2.2); set(feeling.dismay, to.dismay ?? 0, 3); set(feeling.rhythm, to.rhythm ?? 0, 0.8)
  hot.value.set(at.x, at.z, to.radius ?? 30, THREE.MathUtils.damp(hot.value.w, to.hot ?? 0, pace, dt)); const far = Math.hypot(look.value.x - at.x, look.value.z - at.z) > 60, k = far ? 1 : 1 - Math.exp(-6 * dt); look.value.x += (at.x - look.value.x) * k; look.value.y += (at.y + 1 - look.value.y) * k; look.value.z += (at.z - look.value.z) * k
}
/** Claps per second when the stand claps together. */
export const BEAT = 1.9

const id = (c: Clip) => clipId(c).toFixed(1)
const pick = (dice: string, list: Clip[]) => list.slice(0, -1).reduceRight((rest, c, i) => `(${dice} < ${((i + 1) / list.length).toFixed(4)} ? ${id(c)} : ${rest})`, id(list[list.length - 1]!))

/** who = character, temper, dice (negative for those with a flag), liveliness. mood_() decides what somebody does right now. */
export const GLSL_MOOD = /* glsl */`
  attribute vec4 who; uniform float uEx, uT, uTense, uDismay, uRhythm; uniform vec4 uHot; uniform vec3 uLook;
  float wIdle, wTense, wClap, wCheer, tIdle, tTense, tClap, tCheer, cIdle, cTense, cClap, cCheer;
  float dice_(float k) { return fract(abs(who.z) * k); }
  void mood_(vec2 at) {
    float r = abs(who.z); vec2 d = at - uHot.xy; bool flag = who.z < 0.0;
    float e = clamp((uEx + uHot.w * exp(-dot(d, d) / (uHot.z * uHot.z))) * who.w * 1.45 - who.y * 0.6, 0.0, 1.1) + 0.07 * sin(uT * (0.35 + r * 0.4) + r * 50.0);
    float clap = smoothstep(0.15, 0.27, e), cheer = smoothstep(0.46, 0.64, e) * step(0.2, dice_(313.1)), sad = uDismay * step(dice_(71.3), 0.45), tense = max(sad, uTense * smoothstep(0.15, 0.5, who.w * 1.25 - dice_(57.7) * 0.75));
    clap *= 1.0 - max(sad, tense * 0.85); cheer *= 1.0 - tense; wCheer = cheer; wClap = clap * (1.0 - cheer); wTense = (1.0 - max(clap, cheer)) * tense; wIdle = max(0.0, 1.0 - wCheer - wClap - wTense);
    tIdle = uT * (0.09 + 0.09 * r) + r * 7.0; tTense = uT * (0.3 + 0.25 * r) + r * 3.0; tCheer = uT * (0.75 + 0.7 * dice_(23.9)) + r * 5.0;
    tClap = dice_(131.7) < uRhythm ? uT * ${BEAT.toFixed(2)} + (r - 0.5) * 0.12 : uT * (1.7 + 1.0 * r) + r * 9.0;
    cIdle = ${pick('dice_(91.7)', ['pockets', 'folded', 'rub', 'talk', 'pockets', 'film', 'folded', 'talk', 'pockets', 'rub'])}; cTense = sad > 0.4 ? ${id('dismay')} : ${id('tense')};
    cClap = ${pick('dice_(17.3)', ['bell', 'clap', 'clap', 'clapHigh', 'clap', 'clap', 'clap', 'clapHigh'])}; cCheer = ${pick('dice_(41.9)', ['cheer', 'jump', 'fist', 'cheer', 'wave', 'jump', 'fist', 'cheer'])};
    if (flag) { cIdle = cTense = ${id('hold')}; cClap = cCheer = ${id('wave')}; tClap = tCheer = uT * (0.45 + 0.25 * r) + r * 5.0; }
    if (cClap == ${id('bell')}) tClap = uT * (0.9 + 0.3 * r) + r * 9.0;
  }`

/** stand_() bends a solid figure, lets it look at the action and returns its normal. */
export const GLSL_STAND = /* glsl */`${GLSL_BONES}
  attribute vec4 _bone, _kind, _face;
  float share_(float b) { return b < 0.5 ? 0.0 : b < 1.5 ? 0.1 : b < 2.5 ? 0.2 : b < 3.5 ? 0.35 : b < 4.5 ? 0.65 : b < 5.5 ? 1.0 : mod(b - 6.0, 7.0) < 3.5 ? 0.35 : 0.0; }
  vec3 stand_(vec3 p, inout vec3 n, mat4 place) {
    float sex = _kind.w / 255.0; mood_(place[3].xz); mX = mY = mZ = vec4(0.0);
    bend_(_bone, loop_(sex, cIdle, tIdle), wIdle); bend_(_bone, loop_(sex, cTense, tTense), wTense); bend_(_bone, loop_(sex, cClap, tClap), wClap); bend_(_bone, loop_(sex, cCheer, tCheer), wCheer);
    float grin = clamp(wCheer * (0.55 + 0.45 * sin(uT * 3.0 + who.z * 40.0)) + wClap * 0.12 + wTense * 0.3, 0.0, 1.0); vec3 q = moved_(p + _face.xyz * (0.06 / 32767.0) * grin); n = turned_(n);
    vec3 to = uLook - place[3].xyz; float yaw = atan(dot(to, place[0].xyz), dot(to, place[2].xyz)), care = 1.0 - wIdle * step(dice_(37.3), 0.3) * step(0.0, sin(uT * 0.21 + who.z * 60.0));
    yaw = clamp(yaw, -1.25, 1.25) * smoothstep(2.9, 2.2, abs(yaw)) * care * (abs(cIdle - ${id('talk')}) < 0.5 ? 1.0 - wIdle : 1.0);
    float a = yaw * mix(share_(_bone.y), share_(_bone.x), _bone.z / 255.0), c = cos(a), s = sin(a); q.xz = vec2(c * q.x + s * q.z, c * q.z - s * q.x); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x);
    return q;
  }`

/** Colours of one person: jacket, trousers, hat, skin, and hair by the dice. */
export const GLSL_TINTS = 'attribute vec3 cJ, cT, cH, cS; varying vec3 vJ, vT, vH, vS, vHair;'
export const GLSL_TINT = /* glsl */`vJ = cJ; vT = cT; vH = cH; vS = cS; float hair_ = dice_(29.3); vHair = hair_ < 0.3 ? vec3(0.030, 0.019, 0.012) : hair_ < 0.6 ? vec3(0.085, 0.048, 0.026) : hair_ < 0.8 ? vec3(0.30, 0.20, 0.095) : hair_ < 0.92 ? vec3(0.30, 0.29, 0.28) : vec3(0.20, 0.065, 0.024);`
/** Light that the snow of the open arena throws at the stands: from below and from the side the camera looks from. */
export const GLSL_ARENA = /* glsl */`
  float up_ = clamp(-normalize((vec4(normal, 0.0) * viewMatrix).xyz).y * 0.5 + 0.5, 0.0, 1.0), open_ = max(0.0, dot(normal, normalize(vViewPosition)));
  outgoingLight += diffuseColor.rgb * uBounce * (0.35 + 0.9 * up_ + 1.5 * open_ * open_);`
export const GLSL_DRESS = /* glsl */`uniform vec3 uBounce; varying vec3 vJ, vT, vH, vS, vHair;
  vec3 dress(vec4 a, vec3 kind) { vec3 c = vJ * a.r + vT * a.g + vH * a.b + vS * max(0.0, 1.0 - a.r - a.g - a.b); c = mix(mix(c, vHair, kind.z), vec3(0.9), kind.y) * mix(vec3(1.0), vec3(1.0, 0.50, 0.45), kind.x * 0.75); return mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.9) * a.a * 0.86 + 0.006; }`
