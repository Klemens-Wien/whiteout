/** Snow that stays on people and equipment, 0 none .. 1 after a while in heavy snowfall. Set by the venue. */
export const frost = { value: 0 }
/** `dusted(place, normal, more)` = share of snow at a point of the figure. It gathers where surfaces face the sky. */
export const FROST = /* glsl */ `
uniform float uFrost;
float fr_(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float grain_(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(fr_(i), fr_(i + vec3(1., 0., 0.)), f.x), mix(fr_(i + vec3(0., 1., 0.)), fr_(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(fr_(i + vec3(0., 0., 1.)), fr_(i + vec3(1., 0., 1.)), f.x), mix(fr_(i + vec3(0., 1., 1.)), fr_(i + vec3(1.)), f.x), f.y), f.z); }
float dusted(vec3 p, vec3 n, float more) {
  float k = clamp(uFrost + more, 0., 1.); if (k < .02) return 0.;
  float up = inverseTransformDirection(n, viewMatrix).y, v = grain_(p * 46.) * .34 + grain_(p * 260.) * .66, far_ = smoothstep(.0012, .006, fwidth(p.x) + fwidth(p.y) + fwidth(p.z));
  v = mix(v, .5, far_ * .6);
  return smoothstep(1.00 - .34 * k, 1.34 - .34 * k, up * .42 * uFrost + v * .78 + more * .22) * .85;
}`
export const DUST = (more = '0.') => `{ float ds_ = dusted(vB, normal, ${more}); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .85, .91), ds_); roughnessFactor = mix(roughnessFactor, .9, ds_); }`
