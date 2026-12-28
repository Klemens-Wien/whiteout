import * as THREE from 'three'
import type { VenueLook } from '../../data/venues.ts'
import type { Conditions } from '../../sim/wind.ts'
import { DEG, clamp01, lerp, smoothstep } from '../../sim/math.ts'

/**
 * One atmosphere for everything: the sky dome, the fog of every material and the light sources use the same
 * numbers. The fog chunk of Three.js is replaced by height fog with sun in-scattering; its uniforms live in one
 * shared Float32Array (typed arrays are passed by reference when Three.js clones shader uniforms).
 */
export const ATM = new Float32Array(20)
// [0..2] horizon colour, [3] haze density | [4..6] sun glow, [7] height fog density | [8..10] sun dir, [11] fog base height | [12] falloff, [13] time, [14] night, [15] wetness | [16..18] zenith
const GLSL_ATM = /* glsl */ `
uniform vec4 uAtm[5];
vec3 airColor(vec3 dir) { float s = max(dot(dir, uAtm[2].xyz), 0.0); return uAtm[0].xyz + uAtm[1].xyz * (pow(s, 6.0) * 0.55 + pow(s, 40.0) * 0.45); }
float airAmount(vec3 cam, vec3 ray, float dist) {
  float k = uAtm[3].x, dy = ray.y * dist * k, f = abs(dy) < 0.001 ? 1.0 : (1.0 - exp(-dy)) / dy;
  return 1.0 - exp(-dist * uAtm[0].w - uAtm[1].w * exp(-max(-2.0, (cam.y - uAtm[2].w) * k)) * dist * f);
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
  for (const s of Object.values(THREE.ShaderLib)) (s.uniforms as Record<string, unknown>).uAtm = { value: ATM }
}

export interface Atmosphere {
  sunDir: THREE.Vector3; sunColor: THREE.Color; sunIntensity: number
  zenith: THREE.Color; horizon: THREE.Color; glow: THREE.Color; ground: THREE.Color
  haze: number; fog: number; fogBase: number; fogFall: number
  cloud: number; cloudLight: THREE.Color; cloudDark: THREE.Color
  env: number; exposure: number; night: number; snowfall: number; flood: boolean
}
const mixC = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), clamp01(t))

/** sun = true position for real places, azimuth relative to +z towards +x, degrees */
export function makeAtmosphere(look: VenueLook, c: Conditions, sun?: { az: number; el: number }): Atmosphere {
  const night = c.weather === 'night' ? 1 : 0, az = (sun?.az ?? look.sunAz) * DEG, el = (night ? 34 : sun?.el ?? look.sunEl + (c.hour - 13) * -1.2) * DEG, low = 1 - smoothstep(6, 26, el / DEG)
  const sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize()
  const A: Atmosphere = {
    sunDir, sunColor: mixC('#fff0dc', '#ffc489', low), sunIntensity: lerp(5.4, 5.0, low), zenith: mixC('#2c5f9e', '#416ba6', low), horizon: mixC('#b4cbe0', '#d6cdc8', low), glow: mixC('#5b5038', '#a86a35', low),
    ground: mixC('#c8d2de', '#bcc3d0', low), haze: 0.00011, fog: 0.00022, fogBase: 0, fogFall: 0.006, cloud: 0.32, cloudLight: mixC('#ffffff', '#ffe2c4', low), cloudDark: mixC('#9fb0c4', '#8f93a6', low), env: lerp(0.95, 1.12, low), exposure: lerp(0.9, 1.08, low), night: 0, snowfall: 0, flood: false,
  }
  if (c.weather === 'cloud') Object.assign(A, { sunIntensity: 0.9, zenith: new THREE.Color('#8093a8'), horizon: new THREE.Color('#bcc7d2'), glow: new THREE.Color('#1c1a16'), cloud: 0.93, cloudLight: new THREE.Color('#d6dde4'), cloudDark: new THREE.Color('#8d9aa9'), haze: 0.0002, fog: 0.0005, env: 1.0, ground: new THREE.Color('#b8c2cd'), exposure: 0.8 })
  if (c.weather === 'snow') Object.assign(A, { sunIntensity: 0.5, zenith: new THREE.Color('#9aa7b5'), horizon: new THREE.Color('#bfc8d1'), glow: new THREE.Color('#0c0c0b'), cloud: 1, cloudLight: new THREE.Color('#c9d1d9'), cloudDark: new THREE.Color('#a3adb8'), haze: 0.0013, fog: 0.0012, env: 1.0, ground: new THREE.Color('#b9c2cb'), snowfall: 1, exposure: 0.8, flood: true })
  if (c.weather === 'fog') Object.assign(A, { sunIntensity: 0.55, zenith: new THREE.Color('#aab5c0'), horizon: new THREE.Color('#c6ced6'), glow: new THREE.Color('#1c1a17'), cloud: 1, cloudLight: new THREE.Color('#cfd6dd'), cloudDark: new THREE.Color('#b3bcc6'), haze: 0.0022, fog: 0.0035, fogFall: 0.011, env: 0.98, ground: new THREE.Color('#bcc4cc'), exposure: 0.8, flood: true })
  if (night) Object.assign(A, { sunColor: new THREE.Color('#dfe9ff'), sunIntensity: 2.3, zenith: new THREE.Color('#060b16'), horizon: new THREE.Color('#1a2638'), glow: new THREE.Color('#05070c'), cloud: 0.25, cloudLight: new THREE.Color('#25344a'), cloudDark: new THREE.Color('#0d1523'), haze: 0.00016, fog: 0.0004, env: 1.15, ground: new THREE.Color('#8b9bb4'), night: 1, exposure: 0.95, flood: true })
  return A
}
export function applyAtmosphere(a: Atmosphere) {
  ATM.set([a.horizon.r, a.horizon.g, a.horizon.b, a.haze, a.glow.r, a.glow.g, a.glow.b, a.fog, a.sunDir.x, a.sunDir.y, a.sunDir.z, a.fogBase, a.fogFall, 0, a.night, 0, a.zenith.r, a.zenith.g, a.zenith.b, 0])
}

const SKY_FRAG = /* glsl */ `
precision highp float; varying vec3 vDir; uniform float uCloud, uSeed, uNight, uEnv; uniform vec3 uLight, uDark, uGround;
${GLSL_ATM}
float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float h21(vec2 p) { return h31(vec3(p, 1.7)); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p, int o) { float s = 0.0, a = 0.5; for (int i = 0; i < o; i++) { s += a * vn(p); p = mat2(1.62, 1.18, -1.18, 1.62) * p + 7.3; a *= 0.5; } return s; }
float cover(vec2 p) { vec2 w = vec2(fbm(p * 0.7 + 3.0, 4), fbm(p * 0.7 + 9.0, 4)) - 0.5; float big = fbm(p * 0.55 + uSeed, 3); return fbm(p * vec2(1.0, 1.7) + w * 1.6 + uSeed, 7) * 0.72 + big * 0.42; }
void main() {
  vec3 d = normalize(vDir); float up = max(d.y, 0.0);
  vec3 col = mix(airColor(d), uAtm[4].xyz, pow(clamp(up * 1.15, 0.0, 1.0), 0.52));
  float s = max(dot(d, uAtm[2].xyz), 0.0);
  col += uAtm[1].xyz * pow(s, 90.0) * 1.2 * (1.0 - uNight);
  if (d.y > 0.004) {
    vec2 p = d.xz / (d.y + 0.11) * 1.05; float c = cover(p), th = mix(0.86, 0.12, uCloud), a = smoothstep(th, th + mix(0.2, 0.42, uCloud), c);
    vec2 sd = normalize(uAtm[2].xz + 1e-4); float c2 = cover(p + sd * 0.16); float lit = clamp(0.62 + (c - c2) * 3.0 - max(0.0, c - th - 0.12) * 0.8, 0.0, 1.0);
    vec3 cc = mix(uDark, uLight, lit) + uAtm[1].xyz * pow(s, 10.0) * (1.0 - a * 0.6) * 1.4; cc = mix(airColor(d), cc, smoothstep(0.0, 0.32, d.y));
    col = mix(col, cc, a * smoothstep(0.004, 0.13, d.y) * mix(0.9, 1.0, uCloud));
    float hi = smoothstep(0.52, 0.95, fbm(p * vec2(0.5, 2.6) + 20.0, 6) * 1.25) * 0.34 * (1.0 - uCloud) * smoothstep(0.02, 0.3, d.y); col = mix(col, uLight, hi * (1.0 - uNight * 0.7));
    if (uNight > 0.5 && uEnv < 0.5) { vec3 q = d * 260.0, ip = floor(q); float r = h31(ip); if (r > 0.9965) { float st = smoothstep(0.32, 0.0, length(fract(q) - 0.5)); col += vec3(0.75, 0.85, 1.0) * st * (r - 0.9965) * 260.0 * (1.0 - a) * smoothstep(0.03, 0.3, d.y); } }
  }
  if (uEnv > 0.5) { float g = smoothstep(0.02, -0.03, d.y); col = mix(col, uGround, g); if (uNight < 0.5) col += uAtm[1].xyz * 0.0; }
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}`
/** Renders the sky once into a cube map (background) and a prefiltered environment. */
export function bakeSky(r: THREE.WebGLRenderer, a: Atmosphere, size: number, seed: number) {
  applyAtmosphere(a)
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false,
    uniforms: { uAtm: { value: ATM }, uCloud: { value: a.cloud }, uSeed: { value: (seed % 97) * 1.37 }, uNight: { value: a.night }, uEnv: { value: 0 }, uLight: { value: a.cloudLight }, uDark: { value: a.cloudDark }, uGround: { value: a.ground } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY_FRAG,
  })
  const scene = new THREE.Scene(), mesh = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), mat)
  mesh.frustumCulled = false; scene.add(mesh)
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter })
  const cam = new THREE.CubeCamera(0.1, 50, rt), tm = r.toneMapping
  r.toneMapping = THREE.NoToneMapping; cam.update(r, scene)
  mat.uniforms.uEnv!.value = 1
  const pm = new THREE.PMREMGenerator(r), env = pm.fromScene(scene, 0, 0.1, 50)
  pm.dispose(); r.toneMapping = tm; mat.dispose(); mesh.geometry.dispose()
  return { background: rt.texture, env: env.texture, dispose: () => { rt.dispose(); env.dispose() } }
}
