import * as THREE from 'three'

/**
 * The air between camera and picture. The fog of every material, the sky and the light sources share the numbers in
 * one Float32Array (typed arrays are passed by reference when Three.js clones shader uniforms).
 *
 * [0..2] horizon colour, [3] haze density | [4..6] sun glow, [7] height fog density | [8..10] sun direction, [11] fog base
 * [12] fog falloff, [13] mist patches, [14] night, [15] depth of the cloud shadows | [16..18] zenith, [19] sunlight 0..1
 * [20..21] way of the clouds in metres, [22] size of a cloud, [23] share of the sky that they cover
 */
export const ATM = new Float32Array(24)
export const GLSL_ATM = /* glsl */ `
uniform vec4 uAtm[6];
vec3 airColor(vec3 dir) { float s = max(dot(dir, uAtm[2].xyz), 0.0); return uAtm[0].xyz + uAtm[1].xyz * (pow(s, 5.0) * 0.5 + pow(s, 36.0) * 0.5); }
float airHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float airNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(airHash(i), airHash(i + vec2(1, 0)), f.x), mix(airHash(i + vec2(0, 1)), airHash(i + vec2(1, 1)), f.x), f.y); }
/** Sunlight that passes the drifting clouds above a point, 1 = full. */
float cloudShade(vec3 p) {
  if (uAtm[3].w < 0.01) return 1.0;
  vec2 q = (p.xz - uAtm[2].xz / max(uAtm[2].y, 0.2) * p.y - uAtm[5].xy) / uAtm[5].z; float n = airNoise(q) * 0.68 + airNoise(q * 2.7 + 3.7) * 0.32, edge = 1.0 - uAtm[5].w;
  return 1.0 - uAtm[3].w * smoothstep(edge - 0.09, edge + 0.11, n);
}
/** Share of the picture that the air replaces, per colour: blue scatters first, so distance turns blue before it fades. */
vec3 airAmount(vec3 cam, vec3 ray, float dist) {
  float k = uAtm[3].x, dy = ray.y * dist * k, f = abs(dy) < 0.001 ? 1.0 : (1.0 - exp(-dy)) / dy, patches = 1.0;
  if (uAtm[3].y > 0.0 && dist > 90.0) { vec2 e = (cam + ray * dist).xz * 0.0042; float n = airNoise(e) * 0.62 + airNoise(e * 2.3 + 7.1) * 0.38; patches = mix(1.0, smoothstep(0.26, 0.86, n) * 2.3, uAtm[3].y * smoothstep(90.0, 420.0, dist)); }
  float low = uAtm[1].w * exp(-max(-2.0, (cam.y - uAtm[2].w) * k)) * dist * f * patches;
  return 1.0 - exp(-dist * uAtm[0].w * vec3(0.62, 0.95, 1.5) - low);
}`
let installed = false
export function installAtmosphere() {
  if (installed) return
  installed = true
  const C = THREE.ShaderChunk as unknown as Record<string, string>
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vAirRay;\n#endif'
  C.fog_vertex = '#ifdef USE_FOG\n vAirRay = mvPosition.xyz * mat3(viewMatrix);\n#endif'
  C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vAirRay;\n${GLSL_ATM}\n#endif`
  C.fog_fragment = '#ifdef USE_FOG\n { float airD = length(vAirRay); vec3 airR = vAirRay / airD; gl_FragColor.rgb = mix(gl_FragColor.rgb, airColor(airR), airAmount(cameraPosition, airR, airD)); }\n#endif'
  const sun = C.lights_fragment_begin!, at = sun.indexOf('RE_Direct(', sun.indexOf('directionalLight = directionalLights[ i ]')); if (at < 0) throw new Error('light loop of Three.js has changed')
  C.lights_fragment_begin = sun.slice(0, at) + '\n#ifdef USE_FOG\n if (UNROLLED_LOOP_INDEX == 0) directLight.color *= cloudShade(cameraPosition + vAirRay);\n#endif\n\t\t' + sun.slice(at)
  for (const s of Object.values(THREE.ShaderLib)) (s.uniforms as Record<string, unknown>).uAtm = { value: ATM }
}
