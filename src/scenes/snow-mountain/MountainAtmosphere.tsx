import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BackSide, BufferGeometry, Color, Float32BufferAttribute, Group, ShaderMaterial } from 'three'
import { getCourse } from '../../features/snowboarding/systems/courses'
import { randomAt } from '../../features/snowboarding/systems/terrain'
import type { MapId } from '../../features/snowboarding/systems/types'
import { rideView } from '../../features/snowboarding/components/ridePresentation'

function makePeaks() {
  const positions: number[] = [], colors: number[] = []
  const white = new Color('#e8edf1'), rock = new Color('#778a9b')
  for (let p = 0; p < 24; p++) {
    const angle = p / 24 * Math.PI * 2
    const radius = 1150 + randomAt(p, 5, 15) * 220
    const cx = Math.sin(angle) * radius, cz = Math.cos(angle) * radius
    const height = 240 + randomAt(p, 9, 72) * 430
    const ring: [number, number, number][] = []
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, width = 210 + randomAt(i, p, 27) * 160
      ring.push([cx + Math.cos(a) * width, -160, cz + Math.sin(a) * width])
    }
    for (let i = 0; i < 12; i++) {
      const a = ring[i], b = ring[(i + 1) % 12]
      const middle: [number, number, number] = [(a[0] + cx) * .5, height * .32 + randomAt(i, p, 7) * 25, (a[2] + cz) * .5]
      const next: [number, number, number] = [(b[0] + cx) * .5, height * .32 + randomAt(i + 1, p, 7) * 25, (b[2] + cz) * .5]
      const top = [cx + 35, height, cz - 15]
      for (const [vertex, snowy] of [[a, false], [b, false], [middle, true], [b, false], [next, true], [middle, true], [middle, true], [next, true], [top, true]] as const) {
        positions.push(...vertex)
        const color = (snowy ? white : rock).clone().multiplyScalar(.72 + randomAt(i, p, 23) * .3)
        colors.push(color.r, color.g, color.b)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3)); geometry.setAttribute('color', new Float32BufferAttribute(colors, 3)); geometry.computeVertexNormals()
  return geometry
}

export function MountainAtmosphere({ map }: { map: MapId }) {
  const course = getCourse(map), root = useRef<Group>(null)
  const geometry = useMemo(makePeaks, [])
  const material = useMemo(() => new ShaderMaterial({
    side: BackSide, depthWrite: false, uniforms: { topColor: { value: new Color(course.sky) }, bottomColor: { value: new Color(course.fog) } },
    vertexShader: 'varying vec3 vDirection; void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vDirection; uniform vec3 topColor; uniform vec3 bottomColor;
      void main(){vec3 d=normalize(vDirection);float t=smoothstep(-.14,.65,d.y);vec3 c=mix(bottomColor,topColor,t);
      float haze=pow(max(0.,1.-abs(d.y-.09)*4.),6.);c=mix(c,vec3(1.,.94,.86),haze*.3);
      float cloud=sin(d.x*16.+d.z*8.)*.5+sin(d.x*30.-d.z*19.)*.3+sin(d.z*57.+d.x*25.)*.2;
      float band=smoothstep(.17,.24,d.y)*(1.-smoothstep(.31,.39,d.y));c=mix(c,vec3(.98,.98,1.),smoothstep(.12,.64,cloud)*band*.7);
      float sun=pow(max(dot(d,normalize(vec3(-.55,.37,.72))),0.),450.);c+=vec3(1.,.8,.48)*sun*.7;
      gl_FragColor=vec4(c,1.);}`,
  }), [course.sky, course.fog])
  useEffect(() => () => { material.dispose() }, [material])
  useEffect(() => () => geometry.dispose(), [geometry])
  useFrame(() => { if (root.current) root.current.position.set(rideView.x, rideView.y, rideView.z) })
  return <group ref={root}>
    <mesh material={material} renderOrder={-10}><sphereGeometry args={[2400, 24, 16]} /></mesh>
    <mesh geometry={geometry} position-y={-80}><meshStandardMaterial vertexColors roughness={1} fog={false} color={course.fog} /></mesh>
  </group>
}
