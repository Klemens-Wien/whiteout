import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector3, Color, Mesh } from 'three'
import { gameStore } from '../components/gameStore'
import { rideView } from '../components/ridePresentation'
import { terrainHeight } from '../systems/terrain'

const COUNT = 180
type Flake = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number }

function snowParticles() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(COUNT * 3), 3))
  geometry.setAttribute('aLife', new Float32BufferAttribute(new Float32Array(COUNT), 1))
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { color: { value: new Color('#e8faff') } },
    vertexShader: 'attribute float aLife; varying float life; void main(){life=aLife;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(180.*aLife/-p.z,0.,28.);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform vec3 color; varying float life;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(color,smoothstep(.5,.08,d)*life*.7);}',
  })
  return { geometry, material, flakes: Array.from({ length: COUNT }, (): Flake => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1 })) }
}

export function Powder() {
  const particles = useMemo(() => snowParticles(), [])
  const root = useRef<Points>(null), cursor = useRef(0), eventId = useRef(0), counter = useRef(0), emission = useRef(0)
  useEffect(() => () => { particles.geometry.dispose(); particles.material.dispose() }, [particles])
  useFrame((_, delta) => {
    const rider = gameStore.getRider(), snapshot = gameStore.getSnapshot()
    if (!root.current) return
    root.current.visible = snapshot.phase !== 'menu'
    const dt = Math.min(delta, .05), playing = snapshot.phase === 'playing'
    emission.current += playing && rider.grounded ? dt * (60 + Math.abs(rider.vx) * 12) : 0
    let spawn = Math.floor(emission.current)
    emission.current -= spawn
    if (eventId.current !== rider.lastEvent.id) {
      eventId.current = rider.lastEvent.id
      if (rider.lastEvent.kind === 'crash') spawn = 95
      if (rider.lastEvent.kind === 'land') spawn = 35
    }
    for (let i = 0; i < spawn; i++) {
      const flake = particles.flakes[cursor.current++ % COUNT]
      const n = counter.current++
      const rand = (v: number) => Math.sin(n * 78.233 + v * 12.34) * .5 + .5
      Object.assign(flake, { x: rider.x + (rand(1) - .5) * .7, y: rider.y + .2, z: rider.z - .5,
        vx: -rider.vx * .5 + (rand(2) - .5) * 5, vy: 1 + rand(3) * (spawn > 10 ? 9 : 3), vz: -2 - rand(4) * 3, life: .6 + rand(5) * .5, max: 1 })
    }
    const positions = particles.geometry.attributes.position, lives = particles.geometry.attributes.aLife
    particles.flakes.forEach((flake, i) => {
      if (playing) { flake.life = Math.max(0, flake.life - dt); flake.x += flake.vx * dt; flake.y += flake.vy * dt; flake.z += flake.vz * dt; flake.vy -= dt * 6 }
      positions.setXYZ(i, flake.x - rideView.originX, flake.y - rideView.originY, flake.z - rideView.originZ)
      lives.setX(i, flake.life)
    })
    positions.needsUpdate = true; lives.needsUpdate = true
  })
  return <points ref={root} geometry={particles.geometry} material={particles.material} frustumCulled={false} />
}

export function BoardTracks() {
  const count = 320
  const last = useRef(new Vector3()), cursor = useRef(0), previousDistance = useRef(0)
  const track = useMemo(() => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 18), 3))
    return { geometry, samples: new Float64Array(count * 18) }
  }, [])
  const mesh = useRef<Mesh>(null)
  useEffect(() => () => track.geometry.dispose(), [track])
  useFrame(() => {
    const rider = gameStore.getRider(), snapshot = gameStore.getSnapshot()
    if (!mesh.current) return
    mesh.current.visible = snapshot.phase !== 'menu'
    if (rider.distance < previousDistance.current) { track.samples.fill(0); cursor.current = 0 }
    previousDistance.current = rider.distance
    const distance = Math.hypot(rider.x - last.current.x, rider.z - last.current.z)
    if (rider.grounded && rider.crashTimer === 0 && distance > .7 && distance < 4) {
      const j = cursor.current++ % count * 18
      const y = terrainHeight(rider.x, rider.z, snapshot.map, snapshot.seed) + .045
      const a = [last.current.x - .17, last.current.y, last.current.z], b = [last.current.x + .17, last.current.y, last.current.z]
      const c = [rider.x - .17, y, rider.z], d = [rider.x + .17, y, rider.z]
      track.samples.set([...a, ...c, ...b, ...b, ...c, ...d], j)
    }
    if (distance > .7) last.current.set(rider.x, terrainHeight(rider.x, rider.z, snapshot.map, snapshot.seed) + .04, rider.z)
    const positions = track.geometry.attributes.position
    for (let i = 0; i < count * 6; i++) positions.setXYZ(i, track.samples[i * 3] - rideView.originX, track.samples[i * 3 + 1] - rideView.originY, track.samples[i * 3 + 2] - rideView.originZ)
    positions.needsUpdate = true
  })
  return <mesh ref={mesh} geometry={track.geometry} frustumCulled={false}><meshBasicMaterial color="#7897ae" transparent opacity={.23} depthWrite={false} /></mesh>
}

export function RiderShadow() {
  const shadow = useRef<Mesh>(null)
  const normal = useMemo(() => new Vector3(), [])
  const planeNormal = useMemo(() => new Vector3(0, 0, 1), [])
  useFrame(() => {
    if (!shadow.current) return
    const rider = gameStore.getRider(), snapshot = gameStore.getSnapshot()
    const height = terrainHeight(rider.x, rider.z, snapshot.map, snapshot.seed)
    shadow.current.visible = snapshot.phase !== 'menu'
    shadow.current.position.set(rideView.x, height - rideView.originY + .04, rideView.z)
    const dx = terrainHeight(rider.x + .2, rider.z, snapshot.map, snapshot.seed) - terrainHeight(rider.x - .2, rider.z, snapshot.map, snapshot.seed)
    const dz = terrainHeight(rider.x, rider.z + .2, snapshot.map, snapshot.seed) - terrainHeight(rider.x, rider.z - .2, snapshot.map, snapshot.seed)
    normal.set(-dx / .4, 1, -dz / .4).normalize()
    shadow.current.quaternion.setFromUnitVectors(planeNormal, normal)
    const size = 1 + Math.max(0, rider.y - height) * .025
    shadow.current.scale.set(size * .65, size * 1.2, 1)
  })
  return <mesh ref={shadow}><circleGeometry args={[1, 24]} /><meshBasicMaterial color="#486881" transparent opacity={.16} depthWrite={false} /></mesh>
}
