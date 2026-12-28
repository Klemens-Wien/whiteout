import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { AthleteModel, type Outfit } from './athlete/AthleteModel.ts'
import { loadAthleteAssets } from './athlete/assets.ts'
import * as P from './athlete/pose.ts'
import { NATIONS } from '../data/nations.ts'
import { bibStyle } from '../game/bibs.ts'
import { suitsReady } from './athlete/suits.ts'
import { installGrade } from './grade.ts'

interface CloseUp { r: THREE.WebGLRenderer; scene: THREE.Scene; list: [string, P.Pose][]; q: URLSearchParams }
/** Large single figures: ?set=hero shows whole bodies, ?set=head portraits; o = jump | xc | podium. */
function closeUp({ r, scene, list, q }: CloseUp) {
  installGrade(); r.toneMapping = THREE.CustomToneMapping
  const head = q.get('set') === 'head', wide = head ? 0.62 : 1.05, from = Number(q.get('from') ?? 0), shown = list.slice(from, from + (head ? 5 : 6)), outfits: Outfit[] = ['jump', 'xc', 'podium']
  shown.forEach(([, p], n) => {
    const i = n + from, outfit = (q.get('o') as Outfit | null) ?? outfits[i % 3]!, gender = (head ? i < 5 : i < 3) ? 'm' as const : 'w' as const
    const m = new AthleteModel({ gender, outfit, kit: NATIONS[(i * 2) % 15]!.kit, look: { face: i % 5, skin: i % 4, hair: i, hairColor: (i * 3) % 7, build: (i % 3) / 2, height: 1 }, bib: outfit === 'podium' ? undefined : i + 1 })
    m.position.x = (n - (shown.length - 1) / 2) * wide; m.rotation.y = Number(q.get('r') ?? 0.45); m.rig.skiL.visible = m.rig.skiR.visible = !head && q.has('skis'); m.update(p, 1); scene.add(m)
  })
  const cam = new THREE.PerspectiveCamera(head ? 12 : 20, innerWidth / innerHeight, 0.1, 100), y = head ? 1.72 : 0.98; cam.position.set(0, y + (head ? 0 : 0.35), head ? 7.6 : 10.4); cam.lookAt(0, y, 0); r.render(scene, cam); r.render(scene, cam)
}
/** Developer view: a contact sheet of poses. Open with ?lab=athlete&set=jump|xc|face|lod */
export function AthleteLab() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let dead = false
    void (async () => {
      await loadAthleteAssets(); await suitsReady(NATIONS.map((n) => n.code))
      if (dead) return
      const q = new URLSearchParams(location.search), set = q.get('set') ?? 'jump', view = Number(q.get('a') ?? 60)
      const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping
      ref.current!.append(r.domElement)
      const scene = new THREE.Scene(); scene.background = new THREE.Color('#9fb2c4')
      const pm = new THREE.PMREMGenerator(r), es = new THREE.Scene(); es.background = new THREE.Color('#a9bdd0'); const fl = new THREE.Mesh(new THREE.SphereGeometry(20, 16, 8, 0, 6.3, 1.7, 1.5), new THREE.MeshBasicMaterial({ color: '#e8eef4', side: THREE.BackSide })); es.add(fl); scene.environment = pm.fromScene(es).texture; scene.environmentIntensity = 0.75
      const sun = new THREE.DirectionalLight('#fff1dc', 3.2); sun.position.set(6, 8, 7); sun.castShadow = true; sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = -9; c.right = 9; c.top = 6; c.bottom = -6; scene.add(sun)
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.9 })); ground.receiveShadow = true; scene.add(ground)
      const kits = NATIONS.map((n) => n.kit)
      const sets: Record<string, [string, P.Pose][]> = {
        jump: [['gate', P.GATE], ['inrun', P.INRUN], ['push', P.PUSH], ['fl0', P.flight(0, 0, 0, 0)], ['fl1', P.flight(1, 0, 0, 0)], ['flR', P.flight(1, 0.6, 0.6, 0)], ['reach', P.REACH], ['tele', P.telemark(0.3, 0, 0)], ['squat', P.squat(0.4, 0, 0)], ['plow', P.PLOW]],
        v2: Array.from({ length: 10 }, (_, i) => ['v2', P.skateV2(i / 10, 0.5, 7)] as [string, P.Pose]),
        v1: Array.from({ length: 10 }, (_, i) => ['v1', P.skateV1(i / 10, 0.7, 0.1)] as [string, P.Pose]),
        dp: Array.from({ length: 8 }, (_, i) => ['dp', P.doublePole(i / 16, 0.7, 9)] as [string, P.Pose]).concat([['tuck', P.tuck(0)], ['spent', P.SPENT(0)]]),
        face: Array.from({ length: 10 }, (_, i) => ['f', P.stand(i)] as [string, P.Pose]),
        teamj: NATIONS.map((_, i) => ['jump', P.stand(i * 2)] as [string, P.Pose]),
        teamx: NATIONS.map((_, i) => ['xc', P.stand(i * 2)] as [string, P.Pose]),
        hero: Array.from({ length: 6 }, (_, i) => ['hero', i % 3 === 0 ? P.stand(i + 2) : P.stand(i * 3)] as [string, P.Pose]),
        head: Array.from({ length: 10 }, (_, i) => ['head', P.stand(0)] as [string, P.Pose]),
        lod: [0, 1, 2, 0, 1, 2].map((_, i) => ['l', i < 3 ? P.INRUN : P.skateV2(0.2, 0.5, 7)] as [string, P.Pose]),
      }
      const list = sets[set]!, cols = set === 'face' ? 5 : 5, gapX = set === 'face' ? 0.62 : set.startsWith('team') ? 1.35 : 3.1, gapZ = set === 'face' ? 0.62 : 2.6
      if (set === 'hero' || set === 'head') { closeUp({ r, scene, list, q }); document.title = 'ready'; return }
      list.forEach(([, p], i) => {
        if (q.has('i') && Number(q.get('i')) !== i) return
        const jump = set === 'jump' || set === 'teamj' || (set === 'lod' && i < 3)
        const m = new AthleteModel({ gender: set === 'face' ? (i < 5 ? 'm' : 'w') : i % 4 === 3 ? 'w' : 'm', outfit: set === 'face' ? (q.get('o') as 'xc') ?? 'podium' : jump ? 'jump' : 'xc', kit: kits[i % 15]!, look: { face: i % 5, skin: i % 4, hair: i, hairColor: i % 7, build: (i % 3) / 2, height: 1 }, bib: set === 'face' || q.has('nobib') ? undefined : i + 1, bibStyle: bibStyle(NATIONS[i % 15]!.code, (['leader', 'jumper', 'skier'] as const)[i % 5]) })
        if (set.startsWith('team')) m.rig.skiL.visible = m.rig.skiR.visible = m.rig.poleL.visible = m.rig.poleR.visible = q.has('skis')
        const row = Math.floor(i / cols); m.position.set((i % cols - (cols - 1) / 2) * gapX, set === 'face' ? row * 0.55 : set.startsWith('team') ? (2 - row) * 2.1 : 0, set === 'face' || set.startsWith('team') ? 0 : -row * gapZ)
        if (set === 'face') m.rotation.y = Number(q.get('r') ?? 0.4); else m.rotation.y = (view * Math.PI) / 180
        m.update(p, 1); if (set === 'lod') m.setLevel(i % 3)
        scene.add(m)
      })
      const cam = new THREE.PerspectiveCamera(set === 'face' ? 18 : 24, innerWidth / innerHeight, 0.1, 200)
      if (set === 'face') { cam.position.set(0, 1.95, 6.6); cam.lookAt(0, 1.95, 0); if (q.has("i")) { const k = Number(q.get("i")); cam.position.set((k % 5 - 2) * gapX, 1.68 + Math.floor(k / 5) * 0.55, 2.3); cam.lookAt((k % 5 - 2) * gapX, 1.66 + Math.floor(k / 5) * 0.55, 0) } } else if (set.startsWith('team')) { ground.visible = false; cam.fov = 22; cam.updateProjectionMatrix(); cam.position.set(0, 3.1, 17); cam.lookAt(0, 3.05, 0) } else { const f = Number(q.get('i') ?? -1); if (f < 0) { cam.position.set(0, 4.2, 15); cam.lookAt(0, 0.9, -1.2) } else { const x = (f % 5 - 2) * gapX, z = -Math.floor(f / 5) * gapZ; cam.position.set(x, 1.6, z + 5.4); cam.lookAt(x, 0.85, z) } }
      r.render(scene, cam); r.render(scene, cam)
      document.title = 'ready'
    })()
    return () => { dead = true }
  }, [])
  return <div ref={ref} />
}
