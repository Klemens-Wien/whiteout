// A bot that plays through the same touch state as the on-screen pad. Used by the browser tests and the film tool.
export const install = (page) => page.evaluate(() => {
  const N = window.__ne, T = N.input.touch, P = N.input.paceState, clip = (v) => Math.max(-1, Math.min(1, v))
  const EFFORT = [0.28, 0.56, 0.78, 1], EARLIER = 0.94, LATER = 1.06
  let held = 0
  const release = () => { T.a = T.c = false; T.stick = false }

  function thinkJump(play) {
    const h = play.hud, s = play.state
    T.stick = true; T.x = clip(-2.4 * s.r - 0.9 * s.rd); T.y = clip(-2.4 * (s.p - 0.12) - 0.9 * s.pd)
    if (h.stage === 'ready' && (h.light === 2 || h.coached)) T.a = held++ % 8 < 3
    else if (h.phase === 'inrun' && h.stage === 'run') T.a = h.release ? h.eta > 0.008 : h.eta <= 0.008
    else T.a = h.phase === 'flight' && h.ttg <= 0.02
  }
  function bendAhead(course, dist) {
    let bend = 0
    for (let ahead = 4; ahead < 40; ahead += 6) { const k = course.at(course.curv, dist + ahead); if (Math.abs(k) > Math.abs(bend)) bend = k }
    return bend
  }
  function effortFor(h) {
    const left = h.total - h.dist
    if (left < 250 && h.reserve > 0.1) return 3
    return h.reserve > 0.55 ? 2 : h.reserve > 0.2 || left < 200 ? 1 : 0
  }
  function thinkRace(play) {
    const h = play.hud, me = play.me, bend = bendAhead(play.course, me.dist), line = Math.abs(bend) > 0.012 ? -Math.sign(bend) * 2 : 0
    T.stick = true; T.x = clip((line - me.d) * 0.9 - me.vd * 0.4)
    T.c = me.v > 7 && me.v > Math.sqrt(5.6 / Math.max(0.002, Math.abs(bend))) * 1.1
    P.level = effortFor(h)
    if (h.tuckable) T.a = !T.c
    else if (h.scheme === 'beat') T.a = h.beatOn && (h.beat < 0.03 || h.beat > 0.985)
    else T.a = !T.a && me.stroke.since >= me.stroke.length * (h.effort < EFFORT[P.level] ? EARLIER : LATER)
  }
  /** Plays without rendering until the condition holds. */
  function run(current, think, until, max) {
    const d = N.director; let t = 0
    for (; t < max; t += 1 / 60) {
      const play = current(); if (!play || until(play)) break
      think(play); d.play.update(1 / 60); d.stage.t += 1 / 60
    }
    release(); d.advance(1 / 60); return t
  }
  window.__bot = {
    jump: (until, max = 40) => run(() => N.director.jump, thinkJump, until, max),
    race: (until, max = 900) => run(() => (N.director.race?.me ? N.director.race : null), thinkRace, until, max),
    /** Plays in real time while the browser renders. Returns a function that hands the controls back. */
    drive() { const stop = N.director.onFrame(() => { const d = N.director; if (d.jump) thinkJump(d.jump); else if (d.race?.me) thinkRace(d.race); else release() }); return () => { stop(); release() } },
  }
})
