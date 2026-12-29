import * as THREE from 'three'
import { GLSL_BONES, clipId, type Clip } from './crowdMoves.ts'
import { GLSL_ARENA, GLSL_DRESS, GLSL_MOOD, GLSL_TINT, GLSL_TINTS, moodUniforms } from './crowdMood.ts'

/** Moments that the far rows show, and the three sides they are seen from. */
const STATES: [Clip, number][] = [['pockets', 0.1], ['folded', 0.3], ['tense', 0], ['clap', 0.5], ['clap', 0], ['cheer', 0.25], ['cheer', 0.75], ['jump', 0.5]]
const VIEWS = [0, Math.PI / 2, Math.PI], FRAME = { w: 1.3, h: 2.5, foot: 0.03 }
export interface Pictures { area: THREE.Texture; shape: THREE.Texture; people: number }

const DEVELOP = {
  vertex: /* glsl */`${GLSL_BONES} attribute vec4 _area, _bone, _kind; attribute vec4 cell; attribute float turn; uniform vec2 uHalf; varying vec4 vA; varying vec3 vN, vK; varying float vSky;
    void main() { mX = mY = mZ = vec4(0.0); bend_(_bone, loop_(_kind.w / 255.0, cell.z, cell.w), 1.0); vec3 q = moved_(position), n = turned_(normal); float c = cos(turn), s = sin(turn);
      q.xz = vec2(c * q.x + s * q.z, c * q.z - s * q.x); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x); vA = _area / 255.0; vK = _kind.xyz / 255.0; vN = n; vSky = _bone.w / 255.0;
      gl_Position = vec4(cell.x + q.x / ${(FRAME.w / 2).toFixed(3)} * uHalf.x, cell.y + ((q.y + ${FRAME.foot}) / ${(FRAME.h / 2).toFixed(3)} - 1.0) * uHalf.y, -q.z * 0.5, 1.0); }`,
  fragment: /* glsl */`uniform float uPass; varying vec4 vA; varying vec3 vN, vK; varying float vSky;
    void main() { vec3 n = normalize(vN); float blush = 1.0 - vK.x * 0.35; vec3 area = mix(vA.rgb, vec3(0.0, 1.0, 0.0), vK.z * 0.9);
      gl_FragColor = uPass < 0.5 ? vec4(area, 1.0) : vec4(n.xy * 0.5 + 0.5, vA.a * blush * mix(0.45, 1.0, vSky), vK.y); }`,
}

function sheet(model: THREE.BufferGeometry, who: number, half: THREE.Vector2): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry(), cells: number[] = [], turns: number[] = []; g.index = model.index
  for (const k of ['position', 'normal', '_area', '_kind', '_bone']) g.setAttribute(k, model.getAttribute(k))
  STATES.forEach(([clip, t], row) => VIEWS.forEach((turn, v) => { cells.push((2 * (who * VIEWS.length + v) + 1) * half.x - 1, (2 * row + 1) * half.y - 1, clipId(clip), t); turns.push(turn) }))
  g.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(cells), 4)); g.setAttribute('turn', new THREE.InstancedBufferAttribute(new Float32Array(turns), 1)); g.instanceCount = turns.length
  return g
}

/** Carries the finished picture over to a plain texture. The multisampled film behind it holds nine times the memory and can go. */
function printer(film: THREE.Texture) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D tFilm; void main() { gl_FragColor = texelFetch(tFilm, ivec2(gl_FragCoord.xy), 0); }', uniforms: { tFilm: { value: film } }, blending: THREE.NoBlending, depthTest: false, depthWrite: false }))
  m.frustumCulled = false; return m
}
const done = new Map<number, Pictures>()
/** Photographs every character in every moment from three sides. Colours stay open: a picture stores jacket, trousers, hat and skin as shares. */
export function takePictures(r: THREE.WebGLRenderer, k: { models: THREE.BufferGeometry[]; moves: THREE.Texture }, cell: number): Pictures {
  const ready = done.get(cell); if (ready) return ready
  const cols = k.models.length * VIEWS.length, rows = STATES.length, half = new THREE.Vector2(1 / cols, 1 / rows), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera()
  const mat = new THREE.ShaderMaterial({ vertexShader: DEVELOP.vertex, fragmentShader: DEVELOP.fragment, uniforms: { tMoves: { value: k.moves }, uHalf: { value: half }, uPass: { value: 0 } }, blending: THREE.NoBlending })
  const sheets = k.models.map((m, i) => sheet(m, i, half)); for (const g of sheets) { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m) }
  const before = { target: r.getRenderTarget(), alpha: r.getClearAlpha(), color: r.getClearColor(new THREE.Color()), auto: r.autoClear }, w = cols * cell, h = rows * cell * 2, film = new THREE.WebGLRenderTarget(w, h, { samples: 4, resolveDepthBuffer: false }), print = printer(film.texture); film.texture.colorSpace = THREE.NoColorSpace
  const [area, shape] = [0, 1].map((pass) => {
    mat.uniforms.uPass!.value = pass; r.setRenderTarget(film); r.setClearColor(0x000000, 0); r.autoClear = true; r.render(scene, cam)
    const t = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }); t.texture.colorSpace = THREE.NoColorSpace; r.setRenderTarget(t); r.render(print, cam); return t.texture
  }) as [THREE.Texture, THREE.Texture]
  film.dispose(); print.geometry.dispose(); print.material.dispose(); r.setRenderTarget(before.target); r.setClearColor(before.color, before.alpha); r.autoClear = before.auto; mat.dispose(); for (const g of sheets) g.dispose()
  const out = { area, shape, people: k.models.length }; done.set(cell, out); return out
}

/** A person as an upright picture. The side that shows depends on where the camera stands. */
export function pictureMaterial(p: Pictures): THREE.Material {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaToCoverage: true })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tA: { value: p.area }, tN: { value: p.shape } }, moodUniforms())
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_MOOD}${GLSL_TINTS} attribute vec4 aP; attribute float aYaw; varying vec2 vU; varying vec3 vF; varying float vFlip;`)
      .replace('#include <begin_vertex>', `mood_(aP.xz); ${GLSL_TINT}
        vec3 toC = cameraPosition - aP.xyz; toC.y = 0.0; vF = normalize(toC + vec3(1e-4, 0.0, 0.0)); vec3 rt = vec3(vF.z, 0.0, -vF.x), facing = vec3(sin(aYaw), 0.0, cos(aYaw)); float front = dot(vF, facing), view = front > 0.55 ? 0.0 : front > -0.55 ? 1.0 : 2.0;
        vFlip = view == 1.0 ? (dot(facing, rt) < 0.0 ? -1.0 : 1.0) : (dice_(11.3) < 0.5 ? -1.0 : 1.0);
        float beat = fract(tCheer), top = max(max(wCheer, wClap), max(wTense, wIdle)), row = top == wCheer ? (cCheer == ${clipId('jump').toFixed(1)} ? 7.0 : beat < 0.5 ? 5.0 : 6.0) : top == wClap ? (fract(tClap) < 0.5 ? 3.0 : 4.0) : top == wTense ? 2.0 : dice_(91.7) < 0.5 ? 0.0 : 1.0;
        float hop = row == 7.0 ? max(0.0, sin(tCheer * 6.2832)) * 0.2 : row > 4.5 ? abs(sin(tCheer * 6.2832)) * 0.04 : 0.0, sway = sin(uT * (0.7 + who.y * 0.6) + who.z * 50.0) * (0.012 + 0.03 * wCheer);
        vec3 transformed = aP.xyz + rt * ((position.x * ${FRAME.w} + sway * position.y * 2.0) * aP.w) + vec3(0.0, (position.y * ${FRAME.h} - ${FRAME.foot}) * aP.w + hop, 0.0);
        vU = vec2((who.x * 3.0 + view + 0.5 + position.x * vFlip * 0.97) / ${(p.people * VIEWS.length).toFixed(1)}, (row + clamp(position.y, 0.006, 0.994)) / ${STATES.length.toFixed(1)});`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tA, tN; varying vec2 vU; varying vec3 vF; varying float vFlip; ${GLSL_DRESS}`)
      .replace('#include <map_fragment>', `vec4 ar = texture2D(tA, vU, -0.5); float al = clamp((ar.a - 0.42) / max(fwidth(ar.a), 0.0001) + 0.5, 0.0, 1.0); if (al < 0.05) discard; float cover = 1.0 / max(ar.a, 0.05); vec4 nl = texture2D(tN, vU, -0.5) * cover;
        diffuseColor = vec4(dress(vec4(ar.rgb * cover, nl.b), vec3(0.0, nl.a, 0.0)), al);`)
      .replace('#include <normal_fragment_maps>', 'vec2 nx = (nl.xy * 2.0 - 1.0) * vec2(vFlip, 1.0); float nz = sqrt(max(0.05, 1.0 - dot(nx, nx))); normal = normalize((viewMatrix * vec4(vec3(vF.z, 0.0, -vF.x) * nx.x + vec3(0.0, nx.y + 0.15, 0.0) + vF * nz, 0.0)).xyz);').replace('#include <opaque_fragment>', GLSL_ARENA + '\n#include <opaque_fragment>')
  }
  m.customProgramCacheKey = () => 'ne-people-pictures-2'
  return m
}
