import * as THREE from 'three'
import { makeRng } from '../../sim/rng.ts'
import type { VenueGeo } from './geo.ts'
import { patchSnow } from './snow.ts'
import type { WorldTex } from './textures.ts'

/** Stone with a cap of snow. All directions come from the world, so one material serves every rotation. */
export function rockMaterial(tex: WorldTex, rock: string): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: rock, roughness: 0.92 })
  m.onBeforeCompile = (s) => {
    s.uniforms.tRock = { value: tex.rock }; s.uniforms.tSnow = { value: tex.snow }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; vWn = mat3(instanceMatrix) * (normal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz)));')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform sampler2D tRock, tSnow; float cap;')
      .replace('#include <color_fragment>', `vec3 snowPos = vWp, wn = normalize(vWn); vec2 q = abs(wn.x) > abs(wn.z) ? vWp.zy : vWp.xy; vec3 rk = texture2D(tRock, q * 0.31).rgb, rk2 = texture2D(tRock, vWp.xz * 0.23).rgb;
        cap = smoothstep(0.34, 0.52, wn.y + (rk2.b - 0.5) * 0.4 + (rk.b - 0.5) * 0.25); float snowMask = cap; diffuseColor.rgb = mix(diffuseColor.rgb * (0.16 + 1.15 * rk.b), vec3(0.90, 0.92, 0.95), cap);`)
      .replace('#include <normal_fragment_maps>', '{ vec3 n = normalize(wn + vec3(rk.x - 0.5, 0.0, rk.y - 0.5) * 2.2 * (1.0 - cap) + vec3(0.0, cap * 0.5, 0.0)); normal = normalize((viewMatrix * vec4(n, 0.0)).xyz); }')
    patchSnow(s)
  }
  return m
}
/** Lumps that the snow blower left on the banks: same light as the snow around them. */
export function clodMaterial(tex: WorldTex): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: '#eaf0f5', roughness: 0.88 })
  m.onBeforeCompile = (s) => {
    s.uniforms.tSnow = { value: tex.snow }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform sampler2D tSnow;').replace('#include <color_fragment>', 'vec3 snowPos = vWp, dt = texture2D(tSnow, vWp.xz * 1.7 + vWp.y).rgb; float snowMask = 1.0;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(dt.x - 0.5, 0.0, dt.y - 0.5, 0.0)).xyz * 2.4);')
    patchSnow(s)
  }
  return m
}
/** Boulders at the edge of the forest. */
export class Rocks extends THREE.Group {
  private mat: THREE.Material
  constructor(places: number[], shapes: THREE.BufferGeometry[], o: { geo: VenueGeo; tex: WorldTex }) {
    super(); this.mat = rockMaterial(o.tex, o.geo.venue.look.rock); const n = places.length / 4, r = makeRng(19), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), lists: THREE.Matrix4[][] = shapes.map(() => [])
    for (let i = 0; i < n; i++) { const s = places[i * 4 + 3]!; lists[r.int(0, shapes.length - 1)]!.push(M.compose(new THREE.Vector3(places[i * 4], places[i * 4 + 1]! + s * 0.12, places[i * 4 + 2]), Q.setFromEuler(E.set(r.range(-0.25, 0.25), r.range(0, 6.28), r.range(-0.25, 0.25))), new THREE.Vector3(s, s, s)).clone()) }
    lists.forEach((list, k) => { if (!list.length) return; const m = new THREE.InstancedMesh(shapes[k], this.mat, list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = m.receiveShadow = true; this.add(m) })
  }
  dispose() { this.mat.dispose(); this.children.forEach((m) => (m as THREE.InstancedMesh).dispose()) }
}
