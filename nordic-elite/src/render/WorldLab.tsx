import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { loadAthleteAssets } from './athlete/assets.ts'
import { VENUES, rollConditions } from '../data/venues.ts'
import { QUALITY, VenueScene } from './world/VenueScene.ts'

/** Developer view: ?lab=world&v=0&w=sun&q=high&cam=x,y,z&to=x,y,z&fov= */
export function WorldLab() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { void (async () => {
    const Q = new URLSearchParams(location.search), v = VENUES[Number(Q.get('v') ?? 0)] ?? VENUES.find((q) => q.id === Q.get('v'))!, q = QUALITY[(Q.get('q') as 'high') ?? 'high'], num = (k: string, d: string) => (Q.get(k) ?? d).split(',').map(Number) as [number, number, number]
    const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.toneMapping = ({ agx: THREE.AgXToneMapping, aces: THREE.ACESFilmicToneMapping, neu: THREE.NeutralToneMapping, ne: THREE.CustomToneMapping } as const)[(Q.get('tm') as 'agx') ?? 'ne']; ref.current!.append(r.domElement)
    await loadAthleteAssets(); const c = rollConditions(v, 5); c.weather = (Q.get('w') as 'sun') ?? 'sun'; if (Q.has('hr')) c.hour = Number(Q.get('hr')); if (Q.has('wind')) { const [cross, mean, gust] = num('wind', ''); c.wind = { cross, mean, gust } } if (Q.has('snow')) c.snow = Q.get('snow') as 'fresh'
    let time = 1
    const t0 = performance.now(), s = await VenueScene.load(r, v, c, q, (Q.get('part') as 'jump') ?? 'race'); console.warn('load ms', Math.round(performance.now() - t0), 'trees', s.forest.count)
    const cam = new THREE.PerspectiveCamera(Number(Q.get('fov') ?? 45), innerWidth / innerHeight, 0.15, 11000), hill = s.hills[Number(Q.get('hill') ?? -1)]
    const shoot = (from: [number, number, number], at: [number, number, number], o: { fov?: number; radius?: number } = {}) => {
      cam.position.set(...from); const to = new THREE.Vector3(...at)
      if (hill) for (const point of [cam.position, to]) point.applyEuler(hill.rotation).add(hill.position)
      if (Q.has('rel')) { cam.position.y += s.geo.height(cam.position.x, cam.position.z); to.y += s.geo.height(to.x, to.z) }
      cam.fov = o.fov ?? cam.fov; cam.updateProjectionMatrix(); cam.lookAt(to); cam.updateMatrixWorld()
      r.toneMappingExposure = s.atm.exposure * Number(Q.get('ex') ?? 1); const steps = Q.has('wind') ? 60 : 1; for (let i = 0; i < steps; i++) s.update(time += 0.05, 0.05, cam, Q.has('sh') ? new THREE.Vector3(...num('sh', '')) : to, o.radius ?? Number(Q.get('sr') ?? 70), innerHeight)
      r.render(s.scene, cam); r.render(s.scene, cam); return `calls ${r.info.render.calls} tris ${r.info.render.triangles}`
    }
    console.warn(shoot(num('cam', '60,45,120'), num('to', '0,40,-120'))); Object.assign(window, { shoot, hill }); document.title = 'ready'
  })() }, [])
  return <div ref={ref} />
}
