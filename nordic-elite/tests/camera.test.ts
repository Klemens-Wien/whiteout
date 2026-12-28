import { PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { NO_SHIFT, Stage } from '../src/render/Stage.ts'

const renderer = () => ({ shadowMap: {}, info: {}, getPixelRatio: () => 1 }) as unknown as ConstructorParameters<typeof Stage>[0]
describe('camera on phones', () => {
  for (const [w, h] of [[393, 660], [734, 343], [1280, 720]] as const) it(`keeps its proportions at ${w} x ${h}`, () => {
    const cam = new PerspectiveCamera(), st = new Stage(renderer(), cam); st.resize(w, h); st.shift = { wide: 0.12, tall: 0.12 }
    const see = (x: number, y: number) => new Vector3(x, y, 0).project(cam)
    for (let i = 0; i < 3; i++) st.aim({ pos: new Vector3(0, 0, 10), look: new Vector3(), fov: 40 }, 0, 0.1)
    const wide = ((see(1, 0).x - see(0, 0).x) * w) / 2, tall = ((see(0, 1).y - see(0, 0).y) * h) / 2
    expect(cam.aspect).toBeCloseTo(w / h); expect(wide / tall).toBeCloseTo(1, 2); expect(see(0, 0).y).toBeCloseTo(w > h && h > 430 ? 0 : 0.24)
    st.shift = NO_SHIFT; st.aim({ pos: new Vector3(0, 0, 10), look: new Vector3(), fov: 40 }, 0, 0.1); expect(see(0, 0).y).toBeCloseTo(0)
  })
})
