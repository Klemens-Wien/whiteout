import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { VENUES, rollConditions } from '../data/venues.ts'
import type { Conditions } from '../sim/wind.ts'
import { installGrade } from './grade.ts'
import { installAtmosphere } from './world/air.ts'
import { applyAtmosphere, makeAtmosphere } from './world/atmosphere.ts'
import { bakeSky } from './world/sky/bake.ts'

const MOODS: [Conditions['weather'], number, number][] = [['sun', 22, 12], ['sun', 9, 9], ['dusk', 4.5, 16], ['bright', 20, 12], ['cloud', 15, 12], ['wind', 15, 12], ['flurry', 14, 12], ['snow', 12, 12], ['storm', 12, 12], ['fog', 12, 12], ['night', 0, 19]]
/** Developer view: every weather mood towards the sun, across it and away from it. ?lab=sky&q=512&only=2 */
export function SkyLab() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    installAtmosphere(); installGrade()
    const Q = new URLSearchParams(location.search), size = Number(Q.get('q') ?? 512), only = Q.get('only'), list = only ? only.split(',').map((i) => MOODS[Number(i)]!) : MOODS
    const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.CustomToneMapping; r.autoClear = false; ref.current!.append(r.domElement)
    const cols = 3, w = innerWidth / cols, h = innerHeight / list.length, cam = new THREE.PerspectiveCamera(50, w / h, 0.1, 100)
    list.forEach(([weather, el, hour], row) => {
      const a = makeAtmosphere(VENUES[0]!.look, { ...rollConditions(VENUES[0]!, 5), weather, hour }, { az: 0, el }); applyAtmosphere(a)
      const sky = bakeSky(r, a, size, 63 + row * 7), scene = new THREE.Scene(); scene.background = sky.background; scene.environment = sky.env; scene.environmentIntensity = a.env
      const sun = new THREE.DirectionalLight(a.sunColor, a.sunIntensity); sun.position.copy(a.sunDir); scene.add(sun)
      const snow = new THREE.Mesh(new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2).translate(0, -1.6, 0), new THREE.MeshStandardMaterial({ color: '#f0f3f7', roughness: 0.9 })), ball = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 20), new THREE.MeshStandardMaterial({ color: '#c81e2b', roughness: 0.6 })); scene.add(snow, ball)
      r.toneMappingExposure = a.exposure
      for (let c = 0; c < cols; c++) { const az = [0, 1.75, Math.PI][c]!; cam.lookAt(Math.sin(az), 0.22, Math.cos(az)); cam.updateMatrixWorld(); ball.position.set(Math.sin(az + 0.45) * 5, -0.6, Math.cos(az + 0.45) * 5); r.setViewport(c * w, innerHeight - (row + 1) * h, w, h); r.setScissor(c * w, innerHeight - (row + 1) * h, w, h); r.setScissorTest(true); r.render(scene, cam) }
      r.setScissorTest(false)
    })
    document.title = 'ready'
  }, [])
  return <div ref={ref} />
}
