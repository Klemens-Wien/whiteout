import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BackSide, BufferGeometry, Color, Float32BufferAttribute, Group, ShaderMaterial } from 'three'
import { getCourse } from '../../features/snowboarding/systems/courses'
import { randomAt } from '../../features/snowboarding/systems/terrain'
import type { MapId } from '../../features/snowboarding/systems/types'
import { rideView } from '../../features/snowboarding/components/ridePresentation'

function makePeaks() {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const white = new Color('#dfeaf0'), rock = new Color('#9fb5c5')
  const slices = 192, rings = 12
  for (let r = 0; r <= rings; r++) for (let i = 0; i <= slices; i++) {
    const angle = i / slices * Math.PI * 2
    const radius = 720 + r * 82
    const crest = 250 + Math.abs(Math.sin(angle * 3.0 + 1)) * 260 + Math.abs(Math.sin(angle * 7.0 - 2)) * 180
    const profile = Math.pow(Math.max(0, Math.sin(r / rings * Math.PI)), 1.4)
    const fluting = Math.abs(Math.sin(angle * 23 + r * .3)) * 48 * profile
    const y = -300 + crest * profile - fluting + randomAt(i % slices, r, 82) * 18 * profile
    positions.push(Math.sin(angle) * radius, y, Math.cos(angle) * radius)
    const snowy = Math.min(1, Math.max(0, (y + 110) / 150))
    const shade = .84 + Math.sin(angle * 23 + r * .3) * .09
    const color = rock.clone().lerp(white, snowy).multiplyScalar(shade)
    colors.push(color.r, color.g, color.b)
    if (r < rings && i < slices) { const a = r * (slices + 1) + i, b = a + slices + 1; indices.push(a, b, a + 1, a + 1, b, b + 1) }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3)); geometry.setAttribute('color', new Float32BufferAttribute(colors, 3)); geometry.setIndex(indices); geometry.computeVertexNormals()
  return geometry
}

export function MountainAtmosphere({ map }: { map: MapId }) {
  const course = getCourse(map), root = useRef<Group>(null)
  const geometry = useMemo(() => makePeaks(), [])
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
    <mesh geometry={geometry}><meshStandardMaterial vertexColors fog={false} color={course.fog} roughness={1} /></mesh>
  </group>
}
