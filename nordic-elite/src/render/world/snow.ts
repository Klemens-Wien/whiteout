import * as THREE from 'three'

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0]

/**
 * How snow answers to light, shared by the ground, the trail and the hill. Call `patchSnow` last: it needs the
 * variables `snowPos` (world position) and `snowMask` (0..1, 0 = rock, wood or paint).
 */
const PARS = /* glsl */ `
vec3 sunSeen = vec3(0.0);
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
/** Light that enters the snow leaves it softer and bluer next to the shadow line, and glows when the sun stands behind it. */
const LIGHT = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
{ vec3 sunV = normalize((viewMatrix * vec4(uAtm[2].xyz, 0.0)).xyz), eye = normalize(vViewPosition); float ndl = dot(normal, sunV), wrap = smoothstep(-0.55, 0.7, ndl) - saturate(ndl);
  float into = pow(saturate(dot(-eye, sunV)), 5.0), graze = pow(1.0 - saturate(dot(normal, eye)), 3.0);
  reflectedLight.directDiffuse += sunSeen * diffuseColor.rgb * snowMask * RECIPROCAL_PI * (vec3(0.16, 0.24, 0.36) * max(wrap, 0.0) + vec3(0.42, 0.40, 0.38) * into * (0.25 + graze));
  reflectedLight.directSpecular += sunSeen * snowMask * snowGlints(snowPos, normalize(cameraPosition - snowPos), uAtm[2].xyz) * 1.7;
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
  s.fragmentShader = s.fragmentShader.replace('void main() {', PARS + '\nvoid main() {')
    .replace('#include <lights_fragment_begin>', lightLoop()).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + LIGHT)
}
