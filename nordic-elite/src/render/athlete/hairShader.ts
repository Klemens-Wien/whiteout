/**
 * Hair and lashes. A bundle is a strip with uv = (number of the bundle + place across, place along). The shader cuts
 * it into strands of different length, so that edges look combed instead of cut.
 */
export const HAIR_PARS = /* glsl */ `
float hs_(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float ns_(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hs_(i), hs_(i + 1.), f); }
/** x = brightness of the strand, y = how much of the pixel hair covers, z = noise that shifts the highlight. */
vec3 strands_(vec2 uv) {
  float n = floor(uv.x), x = clamp(fract(uv.x) / .94, 0., 1.), t = uv.y, w = fwidth(uv.x), near = smoothstep(.20, .05, w), own = hs_(n + 3.), edge = min(x, 1. - x) * 2.;
  float id = floor(x * 11.) + n * 11., one = hs_(id), aa = max(fwidth(t), .02);
  float tone = ns_(uv.x * 15. + t * 1.2 + own * 9.) * .55 + ns_(uv.x * 41. - t * .7) * .45;
  float end = .58 + .38 * one - .34 * (1. - smoothstep(0., .5, edge)), fine = mix(.42, ns_(uv.x * 34. + own * 7.), smoothstep(.09, .03, w)), root = .12 * fine * fine + .03 * hs_(id + 5.) + .05 * smoothstep(.5, 0., edge);
  float cover = smoothstep(end + aa, end - aa, t) * smoothstep(root - .02, root + .04 + aa, t);
  float gap = smoothstep(.45, 1., abs(fract(x * 11.) - .5) * 2.) * smoothstep(.15, .95, t) * (.35 + .65 * step(edge, .5));
  return vec3((.74 + .52 * mix(.5, tone, near)) * (.965 + .07 * own) * mix(.88, 1.03, smoothstep(0., .4, t)), mix(smoothstep(1.02, .86, t), cover * (1. - gap * .85), near), tone - .5);
}`

/** Moves strands: short hair trembles, a tail or a braid swings with the head. uSwing in metres, model space. */
export const HAIR_MOVE = /* glsl */ `
  { float t_ = uv.y * uv.y, far_ = smoothstep(.10, .30, length(vB - vec3(0., .07, .01))), hang_ = far_ * far_ * step(vB.z, -.05);
    float ph_ = position.x * 90. + position.y * 60. + floor(uv.x) * 1.7, beat_ = sin(uAir.w * 11. + ph_) * .6 + sin(uAir.w * 17.3 - ph_ * 1.7) * .4;
    transformed += normalize(uFlow + vec3(0., .001, 0.)) * uPull * t_ * (.0045 + .0035 * beat_) + objectNormal * beat_ * uPull * t_ * .0022;
    transformed += uSwing * hang_ * 1.6 + vec3(beat_ * .7, 0., beat_ * .3) * uPull * hang_ * .010; }`

/** Two highlights along the strand after Kajiya and Kay: a white one and a wider one in the colour of the hair. */
export const HAIR_LIGHT = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
  if (vId == 9.) {
    vec3 p1_ = dFdx(vViewPosition), p2_ = dFdy(vViewPosition); float du1_ = dFdx(vHair.x), du2_ = dFdy(vHair.x);
    vec3 along_ = p1_ * du2_ - p2_ * du1_, eye_ = normalize(vViewPosition), half_ = normalize(directionalLights[0].direction + eye_);
    if (dot(along_, along_) > 1e-14 && fwidth(floor(vHair.x)) < .5) {
      along_ = normalize(along_); float seen_ = dot(reflectedLight.directDiffuse, vec3(.333)) / max(dot(diffuseColor.rgb, vec3(.333)), .01);
      float a_ = dot(normalize(along_ + normal * (hair_.z * .5 + .06)), half_), b_ = dot(normalize(along_ + normal * (hair_.z * .7 - .16)), half_);
      outgoingLight += seen_ * (vec3(.055) * pow(max(0., 1. - a_ * a_), 46.) + diffuseColor.rgb * .52 * pow(max(0., 1. - b_ * b_), 5.));
    }
  }
#endif`

/** Lashes: uv = (place along the lid, 0 root .. 1 tip). Upper lid at x < 1.5. */
export const LASH = /* glsl */ `
  { float lower_ = step(1.5, vLash.x), x_ = fract(vLash.x), w_ = fwidth(vLash.x), near_ = smoothstep(.05, .012, w_), s_ = abs(fract(x_ * 24. + vLash.y * .6) - .5) * 2.;
    float hair_ = step(s_, (1. - vLash.y) * .85) * (1. - lower_ * .45), line_ = smoothstep(.34, .10, vLash.y) * (1. - lower_ * .75);
    float on_ = max(hair_ * near_ * (1. - vLash.y * .6) * .8, line_ * .85); if (on_ < .1) discard; diffuseColor = vec4(uPal[9].rgb * .3 + vec3(.016), on_); }`
