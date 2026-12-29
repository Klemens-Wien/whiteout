import * as THREE from 'three'
import { GLSL_MARKS, marks } from './marks.ts'
import { GLSL_WIND, air } from './windField.ts'

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0]

/**
 * How snow answers to light, shared by the ground, the trail and the hill. Call `patchSnow` last: it needs the
 * variables `snowPos` (world position) and `snowMask` (0..1, 0 = rock, wood or paint).
 */
const PARS = /* glsl */ `${GLSL_WIND} ${GLSL_MARKS}
vec3 sunSeen = vec3(0.0); float creep_ = 0.0;
/** Snow that the wind drags over the surface in thin, winding streams, 0..1. */
float creeping(vec3 p) {
  float far_ = length(p - cameraPosition); if (uCreep.x < 0.01 || far_ > 520.0) return 0.0;
  vec2 q = vec2(dot(p.xz, uFront), dot(p.xz, vec2(-uFront.y, uFront.x))); q.y += sin(q.x * 0.13 + uAir.w * 0.5) * 0.5 + sin(q.x * 0.37 - uAir.w * 0.9) * 0.16;
  float n = texture2D(tSnow, vec2((q.x - uCreep.y * 0.9) * 0.021, q.y * 0.17)).b, f = texture2D(tSnow, vec2((q.x - uCreep.y * 1.25) * 0.055, q.y * 0.57)).b;
  return uCreep.x * smoothstep(0.50, 0.74, n * 0.62 + f * 0.38 + (airGust(p.xz) - 0.5) * 0.34) * (1.0 - smoothstep(260.0, 520.0, far_));
}
float snowHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
/** Ice crystals that flash when they mirror the light. The grid follows the size of a pixel, so they never blur or crawl. */
float glintLayer(vec3 p, float cell, vec3 halfway) {
  vec3 q = p / cell, id = floor(q); float r = snowHash(id); if (r < 0.62) return 0.0;
  vec3 n = normalize(vec3(snowHash(id + 3.1) - 0.5, 0.62, snowHash(id + 7.7) - 0.5));
  return smoothstep(0.9955, 0.9995, dot(n, halfway)) * smoothstep(0.5, 0.12, length(fract(q) - 0.5)) * (0.35 + 1.3 * r);
}
vec3 snowGlints(vec3 p, vec3 view, vec3 sun) {
  float px = max(length(fwidth(p)) * 0.75, 0.0045), lv = log2(px / 0.0045), base = 0.0045 * exp2(floor(lv)), k = fract(lv); vec3 h = normalize(view + sun);
  float g = glintLayer(p, base * 2.0, h) * (1.0 - k) + glintLayer(p + 5.3, base * 4.0, h) * k;
  return vec3(g) * (1.0 - smoothstep(22.0, 95.0, length(cameraPosition - p)));
}`
const SURFACE = /* glsl */ `
  pressed(snowPos, snowMask, diffuseColor.rgb, normal); creep_ = creeping(snowPos) * snowMask;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.96, 0.99), creep_ * 0.6); normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, creep_ * 0.35));
#include <lights_physical_fragment>`
/** Light that enters the snow leaves it softer and bluer next to the shadow line, and glows when the sun stands behind it. */
const LIGHT = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
{ vec3 sunV = normalize((viewMatrix * vec4(uAtm[2].xyz, 0.0)).xyz), eye = normalize(vViewPosition); float ndl = dot(normal, sunV), wrap = smoothstep(-0.55, 0.7, ndl) - saturate(ndl);
  float into = pow(saturate(dot(-eye, sunV)), 5.0), graze = pow(1.0 - saturate(dot(normal, eye)), 3.0);
  reflectedLight.directDiffuse += sunSeen * diffuseColor.rgb * snowMask * RECIPROCAL_PI * (vec3(0.16, 0.24, 0.36) * max(wrap, 0.0) + vec3(0.42, 0.40, 0.38) * into * (0.25 + graze));
  reflectedLight.directDiffuse += sunSeen * creep_ * (0.07 + 0.45 * into); reflectedLight.directSpecular += sunSeen * snowMask * (1.0 - creep_) * snowGlints(snowPos, normalize(cameraPosition - snowPos), uAtm[2].xyz) * 1.7;
}
#endif`
let lights = ''
/** Copy of the light loop that keeps the colour of the sun after the shadow test. */
function lightLoop(): string {
  if (lights) return lights
  const chunk = THREE.ShaderChunk.lights_fragment_begin, sun = chunk.indexOf('directionalLight = directionalLights[ i ]'), at = chunk.indexOf('RE_Direct(', sun)
  if (sun < 0 || at < 0) throw new Error('light loop of Three.js has changed')
  lights = chunk.slice(0, at) + 'if (UNROLLED_LOOP_INDEX == 0) sunSeen = directLight.color;\n\t\t' + chunk.slice(at)
  return lights
}
export function patchSnow(s: Shader) {
  Object.assign(s.uniforms, air, marks)
  s.fragmentShader = s.fragmentShader.replace('void main() {', PARS + '\nvoid main() {')
    .replace('#include <lights_physical_fragment>', SURFACE).replace('#include <lights_fragment_begin>', lightLoop()).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + LIGHT)
}
