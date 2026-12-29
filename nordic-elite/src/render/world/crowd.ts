import { GLSL_WIND, air } from './windField.ts'
import * as THREE from 'three'
import { AthleteModel } from '../athlete/AthleteModel.ts'
import { CHEER, stand, mix } from '../athlete/pose.ts'
import { NATIONS, drawFlag, nationByCode } from '../../data/nations.ts'
import { makeRng } from '../../sim/rng.ts'
import type { Seat } from './HillModel.ts'

const PEOPLE = 12, POSES = 3, CW = 80, CH = 160
let atlas: THREE.WebGLRenderTarget | null = null
/** Photographs twelve dressed characters in three poses into a texture. Runs once per session. */
export function bakeCrowd(r: THREE.WebGLRenderer): THREE.Texture {
  if (atlas) return atlas.texture
  const rt = new THREE.WebGLRenderTarget(PEOPLE * CW, POSES * CH, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); rt.texture.colorSpace = THREE.NoColorSpace
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-0.56, 0.56, 2.24, 0, 0.1, 20); cam.position.set(0, 0, 8)
  scene.add(new THREE.HemisphereLight('#ffffff', '#c3cad3', 2.2)); const d = new THREE.DirectionalLight('#ffffff', 1.4); d.position.set(1, 2, 3); scene.add(d)
  const rng = makeRng(5), cols = ['#2b3a4e', '#8c2230', '#c9ced3', '#30333a', '#3e5f4a', '#a2571f', '#5b3b63', '#254f7a', '#b8a27a', '#1b1e23', '#7c8791', '#a8303a']
  const state = { tm: r.toneMapping, out: r.outputColorSpace, rt: r.getRenderTarget(), a: r.getClearAlpha(), c: r.getClearColor(new THREE.Color()), ac: r.autoClear }
  r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(rt); r.setClearColor(0x55606c, 0); r.autoClear = true; r.clear(); r.autoClear = false; rt.scissorTest = true
  const plane = (n: number, c: number) => new THREE.Plane(new THREE.Vector3(0, n, 0), c), keep = r.clippingPlanes
  for (let i = 0; i < PEOPLE; i++) {
    // three passes: dark trousers, a thicker jacket, the head. Clipping planes join them at hip and collar.
    const look = { face: i % 5, skin: rng.int(0, 5), hair: i, hairColor: i % 7, build: 0.4 + rng.next() * 0.6, height: rng.range(0.92, 1.05) }, turn = rng.range(-0.5, 0.5), g = i % 2 ? 'w' as const : 'm' as const, dark = ['#1c2026', '#2a2f38', '#23272c', '#39342e'][i % 4]!, jc = cols[i]!
    const mk = (primary: string, second: string) => { const m = new AthleteModel({ gender: g, outfit: 'podium', hat: i % 4 !== 3, look, kit: { ...nationByCode('AUT').kit, primary, secondary: second, accent: primary, xc: [primary, second, primary, primary], jump: [primary, second, primary, primary], lens: '#333' } }); m.rig.skiL.visible = m.rig.skiR.visible = m.rig.poleL.visible = m.rig.poleR.visible = false; m.rotation.y = turn; return m }
    const body = mk(dark, dark), coat = mk(jc, i % 3 === 0 ? cols[(i + 5) % 12]! : jc); body.scale.multiply(new THREE.Vector3(1.12, 1, 1.12)); coat.scale.multiply(new THREE.Vector3(1.4, 1.01, 1.42))
    for (let p = 0; p < POSES; p++) {
      const ps = p === 0 ? stand(i * 3.1) : p === 1 ? mix(stand(i), CHEER(0.25 * i), 0.62) : CHEER(0.45 + i)
      rt.viewport.set(i * CW, p * CH, CW, CH); rt.scissor.set(i * CW, p * CH, CW, CH); r.setRenderTarget(rt)
      for (const [m, planes] of [[body, [plane(-1, 0.84)]], [coat, [plane(1, -0.78), plane(-1, 1.45)]], [body, [plane(1, -1.43)]]] as const) { m.snap(); m.update(ps, 1); scene.add(m); r.clippingPlanes = planes as unknown as THREE.Plane[]; r.render(scene, cam); scene.remove(m) }
    }
    body.dispose(); coat.dispose()
  }
  r.clippingPlanes = keep
  r.setRenderTarget(state.rt); r.toneMapping = state.tm; r.setClearColor(state.c, state.a); r.autoClear = state.ac
  atlas = rt; return rt.texture
}
export const crowdState = { excite: { value: 0.15 }, time: { value: 0 } }
export function buildCrowd(tex: THREE.Texture, seats: Seat[], fill: number, lively = 1): THREE.Mesh {
  const r = makeRng(seats.length + 3), P: number[] = [], T: number[] = []
  for (const s of seats) { if (r.next() > fill) continue; P.push(s.p[0] + r.range(-0.12, 0.12), s.p[1], s.p[2] + r.range(-0.12, 0.12), r.range(0.9, 1.06) * s.s); T.push(r.int(0, PEOPLE - 1), r.next(), r.range(0.8, 1.1), lively) }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.56, 0, 0, 0.56, 0, 0, -0.56, 2.24, 0, 0.56, 2.24, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 1, 3, 2])
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(T), 4)); g.instanceCount = P.length / 4
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaToCoverage: true })
  m.onBeforeCompile = (s) => {
    s.uniforms.tA = { value: tex }; s.uniforms.uEx = crowdState.excite; s.uniforms.uT = crowdState.time
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aP; attribute vec4 aT; uniform float uEx, uT; varying vec2 vU; varying vec3 vF; varying float vS;')
      .replace('#include <begin_vertex>', `vec3 wp = (modelMatrix * vec4(aP.xyz, 1.0)).xyz; vec3 toC = cameraPosition - wp; toC.y = 0.0; vF = normalize(toC); vec3 rt = vec3(vF.z, 0.0, -vF.x);
        float ph = aT.y * 6.283, e = clamp(uEx * aT.w * 1.35 - aT.y * 0.55, 0.0, 1.0), beat = sin(uT * (3.2 + aT.y * 4.0) + ph); float pose = e < 0.12 ? 0.0 : (beat > 0.0 ? 2.0 : 1.0); float hop = max(0.0, beat) * e * 0.16;
        vec3 transformed = aP.xyz + rt * position.x * aP.w + vec3(0.0, position.y * aP.w + hop, 0.0); vU = vec2((aT.x + (position.x / 1.12 + 0.5) * 0.96 + 0.02) / ${PEOPLE}.0, (pose + position.y / 2.24 * 0.98 + 0.01) / ${POSES}.0); vS = aT.z;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA; varying vec2 vU; varying vec3 vF; varying float vS;')
      .replace('#include <map_fragment>', 'vec4 tc = texture2D(tA, vU, -0.5); float al = clamp((tc.a - 0.45) / max(fwidth(tc.a), 0.0001) + 0.5, 0.0, 1.0); if (al < 0.05) discard; diffuseColor = vec4(tc.rgb / max(tc.a, 0.3) * vS * 0.8, al);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(vF * 0.6 + vec3(0.0, 0.8, 0.0), 0.0)).xyz);')
  }
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; return mesh
}

/** Cloth on poles: wind flags at the hill and national flags in the stadium. */
export function buildFlags(items: { p: [number, number, number]; cell: number; w: number; h: number }[], accent: string): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const g2 = c.getContext('2d')!
  NATIONS.forEach((n, i) => drawFlag(g2, n.flag, (i % 8) * 128, Math.floor(i / 8) * 128, 128, 128)); g2.fillStyle = accent; g2.fillRect(7 * 128, 256, 128, 128); g2.fillStyle = '#f08a1c'; g2.fillRect(6 * 128, 256, 128, 128)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  const base = new THREE.PlaneGeometry(1, 1, 8, 3).translate(0.5, -0.5, 0), g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.attributes.position = base.attributes.position!; g.attributes.normal = base.attributes.normal!
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.p)), 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => [i.cell, i.w, i.h])), 3)); g.instanceCount = items.length
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    s.uniforms.tA = { value: tex }; s.uniforms.uT = crowdState.time; Object.assign(s.uniforms, air)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aP; attribute vec3 aS; uniform float uT; varying vec2 vU; varying float vW;' + GLSL_WIND)
      .replace('#include <begin_vertex>', `vec2 wind_ = airAt(aP.xz + vec2(fract(aP.y) * 9.0)); float speed_ = length(wind_), k = smoothstep(0.2, 4.4, speed_), q = position.x, ph = aP.x * 1.7 + aP.z; vec2 uW = speed_ > 0.01 ? wind_ / speed_ : uFront;
        float wob = mix(sin(uT * 2.6 - q * 3.6 + ph) * 0.07, sin(uT * 9.6 - q * 8.0 + ph + position.y * 1.6) * 0.13 + sin(uT * 15.3 - q * 14.0 - ph) * 0.05, k) * q; float droop = (1.0 - k) * 1.32 * q + sin(uT * 3.3 + ph) * 0.05 * q; vec2 sd = vec2(-uW.y, uW.x);
        float cs = cos(droop), sn = sin(droop); vec3 transformed = aP + vec3(uW.x, 0.0, uW.y) * q * cs * aS.y + vec3(sd.x, 0.0, sd.y) * wob * aS.y + vec3(0.0, position.y * aS.z - q * sn * aS.y, 0.0); vU = vec2((mod(aS.x, 8.0) + q * 0.98 + 0.01) / 8.0, 1.0 - (floor(aS.x / 8.0) - position.y * 0.98 + 0.01) / 3.0); vW = wob;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA; varying vec2 vU; varying float vW;').replace('#include <map_fragment>', 'diffuseColor.rgb = texture2D(tA, vU).rgb * (0.9 + vW * 2.2);')
  }
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh
}
