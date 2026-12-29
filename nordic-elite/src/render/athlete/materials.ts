import * as THREE from 'three'
import { drawFlag, type FlagSpec } from '../../data/flags.ts'
import { RIG, type AthleteAssets } from './assets.ts'
import { suitMask } from './suits.ts'
import type { Gender } from '../../sim/athlete.ts'
import { AIR_PARS, RIPPLE, type AirUniforms } from './airflow.ts'
import { DUST, FROST, frost } from './frost.ts'
import { HAIR_LIGHT, HAIR_MOVE, HAIR_PARS, LASH } from './hairShader.ts'

export type Four = [base: string, b: string, c: string, d: string]
/** National outfit. `code` selects the pattern, the two colour sets paint the jumping and the skiing suit. */
export interface Kit { code: string; primary: string; secondary: string; accent: string; jump: Four; xc: Four; helmet: string; helmet2: string; helmet3: string; shell: number; lens: string }
export const SKIN_TONES = ['#e2b196', '#d9a184', '#c98d6c', '#e8bfa8', '#b87a57', '#8a5638']
export const HAIR_COLORS = ['#2a1c14', '#4a3220', '#8a6a42', '#c2a068', '#15110f', '#7a3f22', '#5b4a3c']
export const EYE_COLORS = ['#4d6f8c', '#5a4632', '#56705a', '#3a2b20']

/** Palette slots written by tools/assets/build_athletes.py, then skis and pole (far.ts): colour, roughness, metalness. */
const SLOTS = 20
type Slot = [color: string, rough: number, metal: number]
export function palette(kit: Kit, skin: string, hair: string, eye: string, hat: string): Slot[] {
  return [
    [skin, 0.55, 0], [kit.primary, 0.62, 0], ['#17191c', 0.7, 0], ['#e9ecee', 0.42, 0.05], ['#1b1d20', 0.8, 0], [kit.helmet, 0.24, 0.05],
    ['#16181b', 0.38, 0.1], [kit.lens, 0.07, 0.95], ['#202327', 0.75, 0], [hair, 0.6, 0], ['#e6e2de', 0.22, 0], [eye, 0.15, 0],
    ['#050505', 0.08, 0], [hat, 0.88, 0], [kit.secondary, 0.62, 0], [kit.accent, 0.62, 0], ['#f2f3f4', 0.8, 0],
  ]
}
const paletteUniform = (p: Slot[]) => ({ value: Array.from({ length: SLOTS }, (_, i) => { const s = p[i]!, c = new THREE.Color(s[0]); return new THREE.Vector4(c.r, c.g, c.b, s[1]) }) })
const metalUniform = (p: Slot[]) => ({ value: p.map((s) => s[2]) })

/** Snow light wraps around everything outdoors: a soft bounce from below keeps figures readable. */
const BOUNCE = /* glsl */`
  float up_ = clamp(-normalize((vec4(normal, 0.) * viewMatrix).xyz).y * .5 + .5, 0., 1.);
  outgoingLight += diffuseColor.rgb * uBounce * up_ * up_;`
export const bounce = { value: new THREE.Color(0.1, 0.12, 0.15) }

/** The figure casts its shadow with a coarser body, so skin and cloth look it up a little outside of themselves. */
const CLEAR = (metres: number) => `#ifdef USE_SHADOWMAP
  worldPosition.xyz += inverseTransformDirection(transformedNormal, viewMatrix) * ${metres.toFixed(3)};
#endif
#include <shadowmap_vertex>`
/** Waves that run through cloth in the wind of the ride. `where` is a GLSL expression for the loose parts, 0..1. */
const flutter = (vertex: string, where: string) => vertex.replace('#include <common>', `#include <common>\n${AIR_PARS} uniform float uLoose; ${RIPPLE}`)
  .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
    vec3 rest_ = objectNormal; float wav_ = uLoose * pow(uPull, 1.3) * ${where}, r0_ = ripple_(position, uAir.w);
    objectNormal = normalize(objectNormal - vec3(ripple_(position + vec3(.004, 0., 0.), uAir.w) - r0_, ripple_(position + vec3(0., .004, 0.), uAir.w) - r0_, 0.) * wav_ * 250.);`)
  .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += rest_ * wav_ * r0_;')
const EDGE = /* glsl */`float cut_(float v) { float w = max(fwidth(v), 1e-5) * .75; return smoothstep(-w, w, v); }`
export interface GearOptions { kit: Kit; gender: Gender; air: AirUniforms; bare?: boolean; xc?: boolean; band?: boolean; bib?: THREE.Texture }
/** Height to texture row of the bib, and the middle of the chest, for models too simple to carry texture coordinates. */
const BIB_WRAP = { m: [2.301, -2.577, -0.0225], w: [2.473, -2.457, 0.01] }
export function gearMaterial(p: Slot[], { kit, gender, air, bare, xc, band, bib }: GearOptions): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, alphaToCoverage: true }), head = RIG[gender].joints.head!
  const u = { uPal: paletteUniform(p), uMet: metalUniform(p), uBounce: bounce, uBare: { value: bare ? 1 : 0 }, uXc: { value: xc ? 1 : 0 }, uBand: { value: band ? 1 : 0 }, uHead: { value: new THREE.Vector3(head[0], head[1], head[2]) }, uShell: { value: kit.shell }, uH2: { value: new THREE.Color(kit.helmet2) }, uH3: { value: new THREE.Color(kit.helmet3) }, uK2: { value: new THREE.Color(kit.secondary) }, uK3: { value: new THREE.Color(kit.accent) }, uBib: { value: bib ?? null }, uBibOn: { value: bib ? 1 : 0 }, uWrap: { value: new THREE.Vector3(...BIB_WRAP[gender]) } }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, air, { uFrost: frost })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${AIR_PARS} attribute float _matid; uniform vec4 uPal[${SLOTS}]; uniform float uMet[${SLOTS}]; uniform float uBare, uBand; uniform vec3 uHead; varying vec4 vPal; varying float vMet; varying vec3 vB; varying float vY; varying vec2 vHair; varying float vZ; flat varying float vId;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nint id_ = int(_matid + .5); vPal = uPal[id_]; vMet = uMet[id_]; vId = float(id_); vB = position - uHead; vY = position.y; vZ = position.z; vHair = uv; if (uBand > .5 && id_ == 9) { float k = smoothstep(.052, .026, abs(vB.y - .092)); vec2 c = vec2(0., uHead.z + .012), q = (transformed.xz - c) / vec2(.0775, .0985); float l = length(q); transformed.xz = c + (transformed.xz - c) * mix(1., 1. / max(l, 1.), k); } if (uBare > .5 && (id_ == 6 || id_ == 7)) transformed = vec3(0., 1.6, 0.);\nif (id_ == 9) ' + HAIR_MOVE)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif (abs(_matid - 9.) < .5) objectNormal = normalize(mix(objectNormal, normalize(position - uHead - vec3(0., .05, .01)), .82));').replace('#include <shadowmap_vertex>', CLEAR(0.016))
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vPal; varying float vMet; varying vec3 vB; varying float vY; varying vec2 vHair; varying float vZ; flat varying float vId; uniform float uXc; uniform vec3 uBounce, uH2, uH3, uK2, uK3; uniform float uShell, uBibOn; uniform sampler2D uBib; uniform vec3 uWrap; vec3 hair_; ${EDGE} ${HAIR_PARS} ${FROST}`)
      .replace('#include <color_fragment>', `diffuseColor.rgb = vPal.rgb; float bump_ = 0.;
        if (vId == 5.) { float x = abs(vB.x), y = vB.y, z = vB.z, a = 0., b = 0.;                  // helmet shells
          if (uShell < .5) { a = cut_(.02 - x); b = cut_(.026 - x) - a; }
          else if (uShell < 1.5) { a = cut_(.034 - x) * cut_(x - .012); b = cut_(.041 - x) * cut_(x - .037); }
          else if (uShell < 2.5) { float w = .012 - z - (y - .1) * .75; a = cut_(w); b = cut_(w + .012) - a; }
          else if (uShell < 3.5) { float w = .088 + .35 * (z - .03) - y; a = cut_(w); b = cut_(w + .009) - cut_(w + .003); }
          else { float w = vB.x * .8 + (z - .02) * .35; a = cut_(w); b = cut_(w + .01) - a; }
          diffuseColor.rgb = mix(mix(diffuseColor.rgb, uH2, a), uH3, clamp(b, 0., 1.)); }
        else if (vId == 3.) { float c = uXc > .5 ? cut_(vY - .125 - vB.z * .25) : cut_(vY - .205); if (uXc > .5) diffuseColor.rgb = mix(vec3(.014, .016, .020), vec3(.72), cut_(.030 - vY) * cut_(vB.z + .02)); diffuseColor.rgb = mix(diffuseColor.rgb, uXc > .5 ? vec3(.010, .011, .014) : uK2 * .5, c); diffuseColor.rgb = mix(diffuseColor.rgb, uXc > .5 ? vec3(.62, .85, .02) : uK3, cut_(.006 - abs(vY - (uXc > .5 ? .118 + vB.z * .25 : .198)))); }
        else if (vId == 13.) { float y = vB.y; diffuseColor.rgb = mix(diffuseColor.rgb, uK2, cut_(.0125 - abs(y - .092))); diffuseColor.rgb = mix(diffuseColor.rgb, uK3, max(cut_(.0022 - abs(y - .109)), cut_(.0022 - abs(y - .075)))); float an = atan(vB.x, vB.z - .02); bump_ = sin(an * 130.) * smoothstep(.03, .008, fwidth(an)); diffuseColor.rgb *= .93 + .07 * bump_; }
        else if (vId == 9.) { hair_ = strands_(vHair); if (hair_.y < .06) discard; diffuseColor = vec4(diffuseColor.rgb * hair_.x, hair_.y); bump_ = hair_.z * 1.1; }
        else if (vId == 16. && uBibOn > .5) { float a = atan(vB.x, vZ - uWrap.z) / 6.2831853 + .5, b = fract(a + .5); vec2 da = vec2(dFdx(a), dFdy(a)), db = vec2(dFdx(b), dFdy(b)); if (dot(db, db) < dot(da, da)) da = db; float v = vY * uWrap.x + uWrap.y; diffuseColor.rgb = textureGrad(uBib, vec2(a, clamp(v, .01, .99)), vec2(da.x, dFdx(v)), vec2(da.y, dFdy(v))).rgb; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vId == 9. ? .82 : vPal.a;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMet;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (vId == 9.) normal = normalize(vNormal); if (bump_ != 0.) normal = normalize(normal + vec3(bump_ * .22, 0., 0.));\n' + DUST('step(2.5, vId) * step(vId, 4.5) * smoothstep(.22, .03, vB.y) * .75'))
      .replace('#include <opaque_fragment>', BOUNCE + HAIR_LIGHT + '\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'ne-gear'
  return m
}

/** Race suit: colour regions from distance fields, shared folds and seams, collar line above which the neck shows. */
export interface SuitOptions { kit: Kit; gender: Gender; disc: 'jump' | 'xc'; skin: string; air: AirUniforms; bib: boolean }
export function suitMaterial(a: AthleteAssets, { kit, gender, disc, skin, air, bib }: SuitOptions): THREE.MeshStandardMaterial {
  const loose = disc === 'jump', { joints } = RIG[gender], nk = joints.neck!, col = kit[disc]
  const m = new THREE.MeshStandardMaterial({ map: suitMask(kit.code, disc), normalMap: a.folds[disc], normalScale: new THREE.Vector2(loose ? 1.1 : 1.25, loose ? 1.1 : 1.25), roughness: loose ? 0.92 : 0.8 })
  const u = { uK: { value: col.map((c) => new THREE.Color(c)) }, uShade: { value: a.suitShade }, uSkin: { value: new THREE.Color(skin) }, uNeck: { value: new THREE.Vector4(nk[1] + (gender === 'm' ? 0.019 : 0.024), nk[2], loose ? 1 : 0, 1) }, uBounce: bounce, uLoose: { value: loose ? 0.0062 : 0.002 }, uUnder: { value: new THREE.Vector4(joints.spine2![1]! - 0.02, joints.neck![1]! - 0.03, joints.armL![0]! - 0.02, bib ? (gender === 'm' ? 0.011 : 0.02) : 0) }, uCuff: { value: new THREE.Vector2(joints.handL![0]! - 0.045, loose ? 0.315 : 0.24) } }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, air, { uFrost: frost })
    s.vertexShader = flutter(s.vertexShader, 'smoothstep(.24, .42, position.y) * smoothstep(1.50, 1.30, position.y)').replace('#include <skinning_vertex>', 'transformed -= objectNormal * uUnder.w * smoothstep(uUnder.x, uUnder.x + .05, position.y) * smoothstep(uUnder.y, uUnder.y - .05, position.y) * smoothstep(uUnder.z, uUnder.z - .04, abs(position.x)) + objectNormal * (.021 * smoothstep(uCuff.x, uCuff.x + .02, abs(position.x)) + .014 * smoothstep(uCuff.y, uCuff.y - .03, position.y));\n#include <skinning_vertex>').replace('#include <common>', '#include <common>\nuniform vec4 uUnder; uniform vec2 uCuff;').replace('#include <shadowmap_vertex>', CLEAR(0.012)).replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uK[4], uSkin, uBounce; uniform vec4 uNeck; uniform vec2 uCuff; uniform sampler2D uShade; varying vec3 vB; float skin_ = 0.; vec3 fold_; ${EDGE} ${FROST}`)
      .replace('#include <map_fragment>', `if (abs(vB.x) > uCuff.x + .026) discard; fold_ = texture2D(normalMap, vNormalMapUv).xyz; vec3 k_ = texture2D(map, vMapUv).rgb - .5, w_ = max(fwidth(k_) * .7, vec3(.012)); k_ = smoothstep(-w_, w_, k_); float sh_ = texture2D(uShade, vMapUv).r;
        diffuseColor.rgb = mix(mix(mix(uK[0], uK[1], k_.r), uK[2], k_.g), uK[3], k_.b) * (.62 + .38 * sh_) * mix(1., .34 + .92 * fold_.z, .8);
        float fw_ = fwidth(vMapUv.x) + fwidth(vMapUv.y); if (uNeck.z > .5) { vec2 q_ = fract(vMapUv * 420.) - .5; diffuseColor.rgb *= 1. - .10 * smoothstep(.2, .12, length(q_)) * smoothstep(.0016, .0004, fw_); } else { float kn_ = sin((vMapUv.x + vMapUv.y) * 3600.) * sin((vMapUv.x - vMapUv.y) * 3600.); diffuseColor.rgb *= 1. + kn_ * .05 * smoothstep(.0009, .0002, fw_); }
        if (abs(vB.x) < .1) { float n_ = max(cut_(vB.y - uNeck.x), step(.079, vB.z - uNeck.y) * step(uNeck.x - .024, vB.y)); if (uNeck.w > .5) { if (n_ > .5) discard; } else { diffuseColor.rgb = mix(diffuseColor.rgb, uSkin * .92, n_); skin_ = n_; } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor - k_.b * .10, .55, skin_);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3((fold_.xy * 2. - 1.) * normalScale * (1. - skin_) * mix(.32, 1., smoothstep(.46, .78, vB.y)), 0.); mapN.z = sqrt(max(.08, 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN);' + DUST('smoothstep(.42, .16, vB.y) * .35'))
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= mix(.45, 1., skin_);')
      .replace('#include <opaque_fragment>', `float rim_ = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += diffuseColor.rgb * rim_ * .12;` + BOUNCE + '\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'ne-suit'
  return m
}

export function headMaterial(a: AthleteAssets, p: Slot[], { beard, brow, gaze }: { beard: number; brow: number; gaze: { value: THREE.Vector2 } }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: a.headAlbedo, normalMap: a.headNormal, side: THREE.DoubleSide, alphaToCoverage: true })
  const u = { uPal: paletteUniform(p), uMask: { value: a.headMask }, uBeard: { value: beard }, uGaze: gaze, uBrow: { value: brow }, uBounce: bounce }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float _matid; uniform vec4 uPal[${SLOTS}]; varying vec4 vPal; varying float vSkin; varying vec3 vEye; varying vec2 vLash; flat varying float vId;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nint id_ = int(_matid + .5); vPal = uPal[id_]; vSkin = id_ == 0 ? 1. : 0.; vEye = normal; vLash = uv; vId = float(id_);').replace('#include <shadowmap_vertex>', CLEAR(0.02))
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vPal; varying float vSkin; varying vec3 vEye; varying vec2 vLash; uniform vec2 uGaze; uniform float uBrow; flat varying float vId; vec3 mk_; float hair_; uniform sampler2D uMask; uniform vec4 uPal[${SLOTS}]; uniform float uBeard; uniform vec3 uBounce;`)
      .replace('#include <map_fragment>', `if (vSkin > .5 && !gl_FrontFacing && dot(vNormal, vViewPosition) < 0.) discard; diffuseColor.rgb = vPal.rgb; mk_ = texture2D(uMask, vMapUv).rgb; hair_ = 0.;
        if (vSkin > .5) { diffuseColor.rgb *= texture2D(map, vMapUv).rgb * 2.; float grow = mk_.g * uBeard; hair_ = max(smoothstep(uBrow, .98, mk_.r) * .92 * (1. - uBrow * .35), grow * smoothstep(.62 - .62 * uBeard, .95 - .5 * uBeard, mk_.b)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.80, .82, .88), grow * .55); diffuseColor.rgb = mix(diffuseColor.rgb, uPal[9].rgb * .55, hair_); }
        else if (vId > 2.5 && vId < 3.5) diffuseColor.rgb = vec3(.085, .022, .02);
        else if (vId > 3.5 && vId < 4.5) diffuseColor.rgb = vec3(.62, .58, .50) * (1. - .45 * smoothstep(.40, .5, abs(fract(vLash.x) - .5)) * step(fwidth(vLash.x), .4)) * smoothstep(6.6, 2.6, abs(vLash.x - 6.));
        else if (vId > 7.5 && vId < 8.5) ${LASH}
        else if (vId > 9.5) { vec3 e = normalize(vEye); vec2 g_ = sin(uGaze); vec3 way_ = normalize(vec3(g_, sqrt(max(.1, 1. - dot(g_, g_))))); float r = acos(clamp(dot(e, way_), -1., 1.)), w = max(fwidth(r), .004), an = atan(e.y - way_.y, e.x - way_.x), ring = .75 + .25 * sin(an * 23.) * sin(an * 7. + 1.); vec3 iris = uPal[11].rgb * mix(1.5, .75, smoothstep(.2, .44, r)) * ring;
          vec3 white = mix(uPal[10].rgb, vec3(.62, .30, .27), smoothstep(.75, 1.25, r) * .5); diffuseColor.rgb = mix(iris * smoothstep(.20 - w, .20 + w, r), white, smoothstep(.47 - w, .47 + w, r)); diffuseColor.rgb *= 1. - .22 * smoothstep(.07, .0, abs(r - .47)); diffuseColor.rgb *= mix(1., .42, smoothstep(.08, .5, e.y + abs(e.x) * .25)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSkin > .5 ? mix(.56 - .10 * smoothstep(.55, .9, texture2D(map, vMapUv).r), .8, hair_) : vPal.a;')
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ?', '(gl_FrontFacing || vSkin > .5) ?'))
      .replace('#include <normal_fragment_maps>', 'if (vSkin > .5) { vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.; mapN.xy *= .8; normal = normalize(tbn * mapN); }')
      .replace('#include <opaque_fragment>', `if (vSkin > .5) { float lamp_ = 1.; \n#if NUM_DIR_LIGHTS > 0\n lamp_ = max(dot(directionalLights[0].color, vec3(.333)), .05) * .318; \n#endif\n float lit_ = dot(reflectedLight.directDiffuse, vec3(.333)) / max(dot(diffuseColor.rgb, vec3(.333)), .02) / lamp_; outgoingLight += diffuseColor.rgb * vec3(.12, .02, .008) * lamp_ * smoothstep(.0, .08, lit_) * smoothstep(.5, .12, lit_) * (1. - hair_); }
        if (vSkin > .5) { float sss_ = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.); outgoingLight += diffuseColor.rgb * vec3(.32, .09, .05) * sss_ * .6; }
        if (vId > 9.5) { vec3 back_ = reflect(-normalize(vViewPosition), normal); float sky_ = dot(ambientLightColor + vec3(.35), vec3(.333)); outgoingLight += vec3(.9, .95, 1.) * sky_ * (smoothstep(.978, .992, dot(back_, normalize(vec3(-.35, .60, .72)))) * 1.6 + smoothstep(.0, .9, back_.y) * .10); }` + BOUNCE + '\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'ne-head'
  return m
}

export function bibMaterial(a: AthleteAssets, map: THREE.Texture, air: AirUniforms): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map, normalMap: a.bibFolds, roughness: 0.86, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, air, { uBounce: bounce, uLoose: { value: 0.0058 } }); s.vertexShader = flutter(s.vertexShader, 'smoothstep(1.42, 1.12, position.y)').replace('#include <shadowmap_vertex>', CLEAR(0.012))
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uBounce;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n vec3 fold_ = texture2D(normalMap, vNormalMapUv).xyz; diffuseColor.rgb *= .42 + .72 * fold_.z;')
      .replace('#include <normal_fragment_maps>', 'vec2 tilt_ = (fold_.xy * 2. - 1.) * 1.3; normal = normalize(tbn * vec3(tilt_, sqrt(max(.1, 1. - dot(tilt_, tilt_)))));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor *= .5;').replace('#include <opaque_fragment>', BOUNCE + '\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'ne-bib'
  return m
}

// ---- bibs and skis -------------------------------------------------------------------------------
export interface BibStyle { color?: string; ink?: string; band?: string; code?: string; flag?: FlagSpec; tag?: string }
/** Invented partners, the same names as on the boards around the venue. */
const PARTNERS: [string, string, string][] = [['VARGEN', '#10233f', '#ffffff'], ['LYSMARK', '#c4142c', '#ffffff'], ['FIRNWERK', '#1a1d21', '#d9f222']]
const bibCache = new Map<string, THREE.CanvasTexture>()
/** Size of the printed sheets. Half size saves 4 MB of graphics memory per athlete. */
export const print = { scale: 1 }
/**
 * Start number, laid out after the size limits in the FIS advertising rules 2024/25: digits at least 10 cm high, lower band
 * up to 8 cm, small numbers of up to 6 cm on both sides. The sheet is 0.46 m high, so 512 px = 0.46 m.
 */
export function bibTexture(num: number | string, o: BibStyle = {}): THREE.CanvasTexture {
  const { color = '#f6f7f8', ink = '#10141a', band = '#0d2347', code, flag, tag } = o, key = `${num}|${color}|${ink}|${band}|${code}|${tag}|${print.scale}`
  let t = bibCache.get(key)
  if (t) return t
  const c = document.createElement('canvas'); c.width = 2048 * print.scale; c.height = 512 * print.scale
  const g = c.getContext('2d')!, F = '"Archivo Variable", Arial, sans-serif'; g.scale(print.scale, print.scale); g.fillStyle = color; g.fillRect(0, 0, 2048, 512); g.fillStyle = band; g.fillRect(0, 428, 2048, 84); g.fillRect(0, 0, 2048, 14)
  g.fillStyle = 'rgba(20,30,50,.05)'; for (let y = 20; y < 428; y += 8) g.fillRect(0, y, 2048, 2)
  g.textAlign = 'center'; g.textBaseline = 'middle'
  const face = (x: number) => {
    const s = String(num); g.fillStyle = ink; let px = 316; do { g.font = `850 ${px}px ${F}`; px -= 8 } while (g.measureText(s).width > 500); g.fillText(s, x, 214)
    PARTNERS.forEach((p, i) => { const w = 150, x0 = x - 243 + i * 168; g.fillStyle = p[1]; g.fillRect(x0, 22, w, 40); g.fillStyle = p[2]; g.font = `800 25px ${F}`; g.fillText(p[0], x0 + w / 2, 43, w - 14) })
    if (code) { const w = 78, h = 50, tw = 118, x0 = x - (w + tw) / 2; if (flag) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x0 - 2, 352, w + 4, h + 4); drawFlag(g, flag, x0, 354, w, h) } g.fillStyle = ink; g.font = `800 56px ${F}`; g.fillText(code, x0 + w + tw / 2 + 6, 382) }
    g.fillStyle = band === color ? ink : '#ffffff'; g.font = `800 50px ${F}`; g.fillText(tag ?? 'NORDIC ELITE', x, 472, 470)
  }
  for (const x of [1024, 0, 2048]) face(x)
  for (const x of [512, 1536]) { g.strokeStyle = ink; g.globalAlpha = 0.35; g.lineWidth = 3; g.strokeRect(x - 39, 300, 78, 78); g.globalAlpha = 1; g.fillStyle = ink; g.font = `800 58px ${F}`; g.fillText(String(num), x, 342, 70) }
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  if (bibCache.size > 70) { const k = bibCache.keys().next().value!; bibCache.get(k)!.dispose(); bibCache.delete(k) }
  bibCache.set(key, t)
  return t
}
/** Skis of invented makers. */
export const SKI_STYLES: [base: string, ink: string, brand: string][] = [['#d9f222', '#14181d', 'VARGEN'], ['#ff5c1c', '#ffffff', 'KORVA'], ['#f4f6f8', '#c4142c', 'FIRNWERK'], ['#16b4dc', '#ffffff', 'LYSMARK'], ['#1c2126', '#d9f222', 'BRANDTAL'], ['#ff3d86', '#ffffff', 'TARNQUELL'], ['#29d07c', '#10241a', 'HOLMGARD']]
const skiTexCache = new Map<string, THREE.CanvasTexture>()
export function skiTexture(a: string, b: string, brand: string, xc: boolean): THREE.CanvasTexture {
  const key = `${a}${b}${brand}${xc}`
  let t = skiTexCache.get(key)
  if (t) return t
  const c = document.createElement('canvas'); c.width = 64; c.height = 1024
  const g = c.getContext('2d')!
  g.fillStyle = a; g.fillRect(0, 0, 64, 1024)
  g.fillStyle = b; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 0); g.lineTo(64, 150); g.lineTo(0, 240); g.fill()
  g.beginPath(); g.moveTo(0, 1024); g.lineTo(64, 1024); g.lineTo(64, 830); g.lineTo(0, 900); g.fill()
  g.save(); g.translate(32, 380); g.rotate(-Math.PI / 2); g.fillStyle = b; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${xc ? 44 : 50}px "Archivo Variable", Arial`; g.fillText(brand, 0, 0); g.restore()
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 0, 4, 1024); g.fillRect(60, 0, 4, 1024)
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  skiTexCache.set(key, t)
  return t
}
let skiGeo: Record<string, THREE.BufferGeometry> = {}
/** Lofted ski: side cut, camber line, turned up shovel. Origin at the binding on the snow. */
export function skiGeometry(kind: 'jump' | 'xc'): THREE.BufferGeometry {
  if (skiGeo[kind]) return skiGeo[kind]
  const len = kind === 'jump' ? 2.46 : 1.9, front = kind === 'jump' ? 1.42 : 1.08, th = kind === 'jump' ? 0.014 : 0.016, N = 34
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let i = 0; i <= N; i++) {
    const q = i / N, z = front - q * len
    const w0 = kind === 'jump' ? 0.0525 + 0.004 * Math.cos(q * Math.PI * 2) : 0.0215 + 0.0015 * Math.cos(q * Math.PI * 2)
    const tip = Math.min(1, q / 0.055), tail = Math.min(1, (1 - q) / 0.02)
    const w = w0 * Math.sqrt(1 - (1 - tip) ** 2) * (0.75 + 0.25 * tail) + 0.002
    const up = kind === 'jump' ? 0.16 * Math.max(0, 1 - q / 0.16) ** 2 : 0.11 * Math.max(0, 1 - q / 0.13) ** 2, t = th * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0, q * 1.02 - 0.01))) ** 0.5)
    pos.push(-w, up, z, w, up, z, -w * 0.94, up + t, z, w * 0.94, up + t, z, -w, up, z, w, up, z, -w * 0.94, up + t, z, w * 0.94, up + t, z)
    uv.push(0, 1, 0, 1, 0, 1 - q, 1, 1 - q, 0.02, 0.5, 0.02, 0.5, 0.02, 0.5, 0.02, 0.5)
    if (i < N) { const a = i * 8, b = a + 8; const quad = (p: number, r: number) => idx.push(a + p, b + p, a + r, a + r, b + p, b + r); quad(2, 3); quad(1, 0); quad(6, 4); quad(5, 7) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
  // binding block
  const flat = g.toNonIndexed(); flat.computeVertexNormals()
  const box = new THREE.BoxGeometry(kind === 'jump' ? 0.075 : 0.05, 0.02, 0.24).translate(0, 0.022, -0.01).toNonIndexed()
  const u2 = box.getAttribute('uv') as THREE.BufferAttribute; for (let i = 0; i < u2.count; i++) u2.setXY(i, 0.5, 0.02)
  const merged = new THREE.BufferGeometry()
  for (const k of ['position', 'normal', 'uv'] as const) { const A = flat.getAttribute(k).array as Float32Array, B = box.getAttribute(k).array as Float32Array; const o = new Float32Array(A.length + B.length); o.set(A); o.set(B, A.length); merged.setAttribute(k, new THREE.BufferAttribute(o, k === 'uv' ? 2 : 3)) }
  skiGeo[kind] = merged
  return merged
}
let poleGeo: THREE.BufferGeometry | null = null
/** Pole with grip at the origin, tip along -y. */
export function poleGeometry(len = 1.52): THREE.BufferGeometry {
  if (poleGeo) return poleGeo
  const parts = [new THREE.CylinderGeometry(0.0085, 0.0045, len, 6).translate(0, -len / 2 + 0.04, 0), new THREE.CylinderGeometry(0.013, 0.012, 0.15, 7).translate(0, 0.0, 0), new THREE.ConeGeometry(0.026, 0.05, 7).translate(0, -len + 0.07, 0.008)].map((g) => g.toNonIndexed())
  const out = new THREE.BufferGeometry()
  for (const k of ['position', 'normal'] as const) { const arr = parts.flatMap((g) => Array.from(g.getAttribute(k).array)); out.setAttribute(k, new THREE.Float32BufferAttribute(arr, 3)) }
  poleGeo = out
  return out
}
export const disposeShared = () => { skiGeo = {}; poleGeo = null }
