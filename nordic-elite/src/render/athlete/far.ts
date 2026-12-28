import * as THREE from 'three'
import { poleGeometry, skiGeometry } from './materials.ts'

/** Palette slots behind those of the model files. */
export const SKI_BASE = 17, SKI_INK = 18, POLE = 19
const FIRST_GEAR_BONE = 20
const made = new WeakMap<THREE.BufferGeometry, Map<number, THREE.BufferGeometry>>()

interface Part { geo: THREE.BufferGeometry; bone: number; slot: (v: number) => number }

/** Body with skis and poles in one mesh, so that a distant athlete and every shadow is a single draw. `inset` moves the skin inwards by metres. */
export function farGeometry(body: THREE.BufferGeometry, kind: 'jump' | 'xc', inset = 0): THREE.BufferGeometry {
  const known = made.get(body)?.get(inset); if (known) return known
  const ski = skiGeometry(kind), pole = poleGeometry(), q = ski.getAttribute('uv'), painted = (v: number) => (q.getX(v) !== 0.02 && (q.getY(v) > 0.81 || q.getY(v) < 0.16) ? SKI_INK : SKI_BASE)
  const parts: Part[] = [{ geo: ski, bone: 0, slot: painted }, { geo: ski, bone: 1, slot: painted }]
  if (kind === 'xc') parts.push({ geo: pole, bone: 2, slot: () => POLE }, { geo: pole, bone: 3, slot: () => POLE })
  const bodies = body.getAttribute('position').count, total = parts.reduce((n, p) => n + p.geo.getAttribute('position').count, bodies)
  const pos = new THREE.BufferAttribute(new Float32Array(total * 3), 3), nor = new THREE.BufferAttribute(new Float32Array(total * 3), 3), bones = new THREE.BufferAttribute(new Uint8Array(total * 4), 4), weight = new THREE.BufferAttribute(new Uint8Array(total * 4), 4, true), id = new THREE.BufferAttribute(new Uint8Array(total), 1), index: number[] = []
  const P = body.getAttribute('position'), N = body.getAttribute('normal'), B = body.getAttribute('skinIndex'), W = body.getAttribute('skinWeight'), M = body.getAttribute('_matid')
  for (let i = 0; i < bodies; i++) {
    pos.setXYZ(i, P.getX(i) - N.getX(i) * inset, P.getY(i) - N.getY(i) * inset, P.getZ(i) - N.getZ(i) * inset); nor.setXYZ(i, N.getX(i), N.getY(i), N.getZ(i))
    bones.setXYZW(i, B.getX(i), B.getY(i), B.getZ(i), B.getW(i)); weight.setXYZW(i, W.getX(i), W.getY(i), W.getZ(i), W.getW(i)); id.setX(i, M.getX(i))
  }
  for (let i = 0; i < body.index!.count; i++) index.push(body.index!.getX(i))
  let at = bodies
  for (const { geo, bone, slot } of parts) {
    const p = geo.getAttribute('position'), n = geo.getAttribute('normal')
    for (let i = 0; i < p.count; i++) { pos.setXYZ(at + i, p.getX(i), p.getY(i), p.getZ(i)); nor.setXYZ(at + i, n.getX(i), n.getY(i), n.getZ(i)); bones.setXYZW(at + i, FIRST_GEAR_BONE + bone, 0, 0, 0); weight.setXYZW(at + i, 1, 0, 0, 0); id.setX(at + i, slot(i)) }
    for (let i = 0; i < (geo.index?.count ?? p.count); i++) index.push(at + (geo.index?.getX(i) ?? i))
    at += p.count
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', pos); out.setAttribute('normal', nor); out.setAttribute('skinIndex', bones); out.setAttribute('skinWeight', weight); out.setAttribute('_matid', id); out.setIndex(index)
  if (!made.has(body)) made.set(body, new Map())
  made.get(body)!.set(inset, out); return out
}

const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
/** Draws nothing in the picture, only into the shadow map. */
export function shadowBody(geo: THREE.BufferGeometry): THREE.SkinnedMesh {
  const m = new THREE.SkinnedMesh(geo, unseen); m.castShadow = true
  m.onBeforeRender = () => geo.setDrawRange(0, 0)
  m.onBeforeShadow = () => geo.setDrawRange(0, Infinity)
  return m
}
