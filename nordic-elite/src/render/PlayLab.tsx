import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { nationByCode } from '../data/nations.ts'
import { VENUES, rollConditions } from '../data/venues.ts'
import { JumpPlay, type JumpCam } from '../game/JumpPlay.ts'
import { flatSkills, juryGate } from '../sim/jury.ts'
import { airDensity, makeWind, snowFriction } from '../sim/wind.ts'
import { Stage } from './Stage.ts'
import { QUALITY } from './world/VenueScene.ts'

/** Developer view: fast-forwards a jump and renders the moments given in ?at=2,5,8 as a contact sheet. */
export function PlayLab() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { void (async () => {
    const Q = new URLSearchParams(location.search), v = VENUES[Number(Q.get('v') ?? 0)]!, at = (Q.get('at') ?? '1,3,6').split(',').map(Number), cols = Number(Q.get('cols') ?? Math.ceil(Math.sqrt(at.length))), rows = Math.ceil(at.length / cols)
    const w = Math.floor(innerWidth / cols), h = Math.floor(innerHeight / rows), r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(w, h)
    const cv = document.createElement('canvas'); cv.width = w * cols; cv.height = h * rows; cv.style.display = 'block'; ref.current!.append(cv); const g = cv.getContext('2d')!
    const cam = new THREE.PerspectiveCamera(50, w / h), st = new Stage(r, cam), c = rollConditions(v, Number(Q.get('seed') ?? 5)); c.weather = (Q.get('w') as 'sun') ?? 'sun'
    await st.load(v, c, QUALITY[(Q.get('q') as 'high') ?? 'medium'], () => {}, 'jump'); st.resize(w, h)
    const hi = Number(Q.get('h') ?? 0), hill = st.venue!.geo.hills[hi]!.hill, sk = flatSkills(Number(Q.get('s') ?? 75)), n = nationByCode(Q.get('n') ?? 'AUT')
    const play = new JumpPlay(st, { hillIndex: hi, env: { hill, wind: makeWind(c.wind, 7), gate: juryGate(hill, c, 85), rho: airDensity(c), mu: snowFriction(c), seed: Number(Q.get('seed') ?? 5) }, params: { skills: sk, massKg: 63, form: 1, assist: 0 }, look: { gender: 'm', outfit: 'jump', kit: n.kit, look: { face: 1, skin: 1, hair: 0, hairColor: 1, build: 0.2, height: 1 }, bib: 24 }, who: { name: 'Testspringer', nation: n.code }, control: 'ai', camera: (Q.get('cam') as JumpCam) ?? 'chase', beat: 0, scoring: { style: true, wind: true } })
    let t = 0
    for (let i = 0; i < at.length; i++) {
      while (t < at[i]!) { play.update(1 / 60); st.t += 1 / 60; t += 1 / 60; if (play.hud.stage === 'landed' && Q.has('replay')) { play.replay(); t = 0; Q.delete('replay') } }
      st.render(0.016); st.render(0.016); g.drawImage(r.domElement, (i % cols) * w, Math.floor(i / cols) * h, w, h)
    }
    console.warn(JSON.stringify(play.score), JSON.stringify({ ...play.hud })); document.title = 'ready'
  })() }, [])
  return <div ref={ref} />
}
