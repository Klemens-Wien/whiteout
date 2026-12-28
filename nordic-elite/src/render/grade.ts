import { Effect } from 'postprocessing'
import * as THREE from 'three'

/**
 * Picture style for every quality level: AgX keeps bright snow and saturated suits apart, the curve afterwards gives back
 * contrast, shadows lean to blue and lights to a warm white.
 */
const GRADE = /* glsl */ `
vec3 CustomToneMapping(vec3 color) {
  vec3 c = pow(clamp(AgXToneMapping(color), 0.0, 1.0), vec3(1.0 / 2.2));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.58); c = pow(c, vec3(0.94));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.28);
  c += mix(vec3(-0.010, -0.002, 0.016), vec3(0.012, 0.003, -0.012), smoothstep(0.15, 0.85, l)) * (1.0 - l * l);
  return pow(clamp(c, 0.0, 1.0), vec3(2.2));
}`
let installed = false
export function installGrade() {
  if (installed) return
  installed = true
  const C = THREE.ShaderChunk as unknown as Record<string, string>
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment!.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', GRADE)
}
/** The same style as a pass, for the levels with post-processing. */
export class GradeEffect extends Effect {
  constructor() {
    installGrade()
    super('GradeEffect', '#include <tonemapping_pars_fragment>\nvoid mainImage(const in vec4 i, const in vec2 uv, out vec4 o) { o = vec4(CustomToneMapping(i.rgb), i.a); }')
  }
}
