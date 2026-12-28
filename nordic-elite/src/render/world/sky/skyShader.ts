import { GLSL_ATM } from '../air.ts'

export const SKY_VERTEX = 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'

/** Marches through a real cloud layer. Runs once per competition day, the result is stored in a cube map. */
export const SKY_FRAGMENT = /* glsl */ `
precision highp float; precision highp sampler3D;
varying vec3 vDir;
uniform sampler3D tNoise;
uniform float uCover, uDensity, uBase, uThick, uScale, uCirrus, uNight, uSunDisc, uSteps;
uniform vec3 uSunCloud, uTop, uBottom, uBelt, uShift;
${GLSL_ATM}
const float EARTH = 6360.0;
float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float shell(float dy, float h) { return -EARTH * dy + sqrt(EARTH * EARTH * dy * dy + 2.0 * EARTH * h + h * h); }

float cloud(vec3 p, bool fine) {
  float h = (length(p + vec3(0.0, EARTH, 0.0)) - EARTH - uBase) / uThick; if (h < 0.0 || h > 1.0) return 0.0;
  vec3 q = p * uScale + uShift;
  float field = texture(tNoise, vec3(q.x * 0.021, 0.37, q.z * 0.026)).r * 0.6 + texture(tNoise, vec3(q.z * 0.055, 0.81, q.x * 0.047)).r * 0.4;
  float cover = clamp(uCover + (field - 0.47) * 1.9, 0.0, 1.0);
  float body = texture(tNoise, q * vec3(0.105, 0.16, 0.105)).r * 0.68 + texture(tNoise, q * vec3(0.29, 0.36, 0.29) + 0.3).r * 0.32;
  float profile = smoothstep(0.0, 0.16, h) * smoothstep(1.0, 0.28 + 0.4 * cover, h);
  float d = body * mix(0.72, 1.25, cover) * profile - (1.0 - cover) * 0.78 - 0.12;
  if (d <= 0.0) return 0.0;
  if (fine) d -= (1.0 - texture(tNoise, q * 0.93 + vec3(0.0, h * 0.2, 0.0)).g) * 0.13 * (1.0 - smoothstep(0.0, 0.5, d)) + (1.0 - texture(tNoise, q * 2.7).g) * 0.05 * (1.0 - smoothstep(0.0, 0.25, d));
  return max(d, 0.0) * uDensity;
}
float phase(float c, float g) { float g2 = g * g; return (1.0 - g2) / pow(max(1.0 + g2 - 2.0 * g * c, 1e-3), 1.5) * 0.0796; }
/** Light that reaches a point inside the cloud, with three orders of scattering. */
vec3 sunIn(vec3 p, float mu) {
  vec3 sd = normalize(vec3(uAtm[2].x, max(uAtm[2].y, 0.12), uAtm[2].z)); float tau = 0.0, s = 0.045;
  for (int i = 0; i < 6; i++) { p += sd * s; tau += cloud(p, i < 2) * s; s *= 1.75; }
  tau *= 9.0; float light = 0.0, amp = 1.0, ext = 1.0, g = 1.0;
  for (int k = 0; k < 3; k++) { light += amp * exp(-tau * ext) * mix(phase(mu, 0.74 * g), phase(mu, -0.22 * g), 0.42); amp *= 0.62; ext *= 0.28; g *= 0.55; }
  return uSunCloud * light * 12.0;
}
vec4 march(vec3 d, float jitter) {
  float t0 = shell(d.y, uBase), t1 = min(shell(d.y, uBase + uThick), t0 + 9.0), n = uSteps, dt = (t1 - t0) / n, t = t0 + dt * jitter, trans = 1.0, depth = 0.0, weight = 0.0; vec3 sum = vec3(0.0); float mu = dot(d, uAtm[2].xyz);
  for (float i = 0.0; i < 96.0; i += 1.0) {
    if (i >= n || trans < 0.01) break;
    vec3 p = d * t; float rho = cloud(p, true);
    if (rho > 0.001) {
      float h = clamp((length(p + vec3(0.0, EARTH, 0.0)) - EARTH - uBase) / uThick, 0.0, 1.0), powder = 1.0 - 0.55 * exp(-rho * 5.0), a = 1.0 - exp(-rho * 9.0 * dt);
      vec3 l = sunIn(p, mu) * powder + mix(uBottom, uTop, h * h * 0.6 + h * 0.4) * (0.42 + 0.58 * exp(-rho * 1.1));
      sum += l * a * trans; depth += t * a * trans; weight += a * trans; trans *= 1.0 - a;
    }
    t += dt;
  }
  float far = weight > 0.0 ? depth / weight : t0, air = 1.0 - exp(-far * 0.017), alpha = 1.0 - trans;
  return vec4(mix(sum, airColor(d) * alpha, air), alpha * (1.0 - smoothstep(60.0, 140.0, t0)));
}
vec3 clearSky(vec3 d) {
  float up = max(d.y, 0.0), s = max(dot(d, uAtm[2].xyz), 0.0);
  vec3 col = mix(airColor(d), uAtm[4].xyz, 1.0 - exp(-up * 3.4)); col *= 1.0 - 0.22 * smoothstep(0.55, 1.0, up);
  float away = max(-dot(normalize(d.xz + 1e-4), normalize(uAtm[2].xz + 1e-4)), 0.0); col += uBelt * away * exp(-pow((up - 0.15) * 7.5, 2.0));
  return col + uAtm[1].xyz * (pow(s, 90.0) * 1.1 + pow(s, 700.0) * 4.0) * (1.0 - uNight);
}
void main() {
  vec3 d = normalize(vDir); vec3 col = clearSky(vec3(d.x, max(d.y, 0.0), d.z)); float hidden = 0.0;
  if (d.y > 0.012) {
    vec2 w = d.xz / (d.y + 0.16); float streak = texture(tNoise, vec3(w.x * 0.11 + uShift.x, 0.2, w.y * 0.42)).r * texture(tNoise, vec3(w.y * 0.83 + 0.4, 0.6, w.x * 0.21)).r;
    col += (uSunCloud * 0.10 + uTop * 0.45) * smoothstep(0.24, 0.62, streak) * uCirrus * smoothstep(0.02, 0.3, d.y);
    vec4 c = march(d, h31(floor(gl_FragCoord.xyz * 1.0))); col = mix(col, c.rgb / max(c.a, 1e-3), c.a); hidden = c.a;
  }
  float s = max(dot(d, uAtm[2].xyz), 0.0); col += uSunCloud * smoothstep(0.99994, 0.99998, s) * uSunDisc * (1.0 - hidden);
  if (uNight > 0.5) { vec3 q = d * 260.0, ip = floor(q); float r = h31(ip); if (r > 0.9965) col += vec3(0.75, 0.85, 1.0) * smoothstep(0.32, 0.0, length(fract(q) - 0.5)) * (r - 0.9965) * 200.0 * (1.0 - hidden) * smoothstep(0.03, 0.3, d.y); }
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}`

/** The finished sky with snow-covered ground below, as light source for all materials. */
export const LIGHT_FRAGMENT = /* glsl */ `
precision highp float; varying vec3 vDir; uniform samplerCube tSky; uniform vec3 uGround;
void main() { vec3 d = normalize(vDir), c = min(textureCube(tSky, vec3(d.x, max(d.y, 0.0), d.z)).rgb, vec3(6.0)); c = mix(c, dot(c, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.92, 0.98, 1.12), 0.5); gl_FragColor = vec4(mix(c, uGround, smoothstep(0.02, -0.03, d.y)), 1.0); }`
