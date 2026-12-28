import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { makeRoster, overall } from '../data/roster.ts'
import type { FormatId } from '../data/rules.ts'
import { VENUES, rollConditions } from '../data/venues.ts'
import { RacePlay, type RaceCam } from '../game/RacePlay.ts'
import { Competition, individualEntries } from '../sim/competition.ts'
import { Stage } from './Stage.ts'
import { QUALITY } from './world/VenueScene.ts'

/** Developer view: a race at the moments given in ?at= (seconds). */
export function RaceLab() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { void (async () => {
    const Q = new URLSearchParams(location.search), v = VENUES[Number(Q.get('v') ?? 0)]!, at = (Q.get('at') ?? '2,12,40').split(',').map(Number), cols = Number(Q.get('cols') ?? Math.ceil(Math.sqrt(at.length))), rows = Math.ceil(at.length / cols), w = Math.floor(innerWidth / cols), h = Math.floor(innerHeight / rows)
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(w, h); const cv = document.createElement('canvas'); cv.width = w * cols; cv.height = h * rows; cv.style.display = 'block'; ref.current!.append(cv); const g = cv.getContext('2d')!
    const cam = new THREE.PerspectiveCamera(50, w / h), st = new Stage(r, cam), c = rollConditions(v, 5); c.weather = (Q.get('w') as 'sun') ?? 'sun'; await st.load(v, c, QUALITY[(Q.get('q') as 'high') ?? 'medium'], () => {}); st.resize(w, h)
    const men = makeRoster(1, 2026).filter((a) => a.gender === 'm' && 2026 - a.birthYear > 20).sort((a, b) => overall(b.skills) - overall(a.skills)).slice(0, Number(Q.get('n') ?? 30))
    const comp = new Competition({ id: 't', name: 'Test', venue: v, hillIndex: 0, format: (Q.get('f') as FormatId) ?? 'mass', gender: 'm', length: 'short', seed: 5, cond: c, entries: individualEntries(men), pressure: 0 }); while (comp.current?.kind === 'jump') { comp.runJumps(comp.jumpsDone()); comp.finishJump() }
    const play = new RacePlay(st, { race: comp.buildRace(), playerId: null, camera: (Q.get('cam') as RaceCam) ?? 'chase', bibs: {}, pursuit: true, laps: 1 }); if (Q.has('i')) play.follow(Number(Q.get('i')))
    let t = 0; const t0 = performance.now(); let frames = 0
    for (let i = 0; i < at.length; i++) { while (t < at[i]!) { play.update(1 / 30); st.t += 1 / 30; t += 1 / 30; frames++ } st.render(0.016); st.render(0.016); g.drawImage(r.domElement, (i % cols) * w, Math.floor(i / cols) * h, w, h) }
    const u = play.hud; console.warn('frames', frames, 'ms/frame', ((performance.now() - t0) / frames).toFixed(2), 'calls', r.info.render.calls, 'tris', r.info.render.triangles, JSON.stringify({ stage: u.stage, rank: u.rank, speed: u.speed, dist: u.dist, section: u.section, reserve: u.reserve, gapA: u.gapA })); document.title = 'ready'
  })() }, [])
  return <div ref={ref} />
}
