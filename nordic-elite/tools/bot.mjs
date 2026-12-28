// A bot that plays through the same touch state as the on-screen pad. Used by screenshots and browser tests.
export const install = (page) => page.evaluate(() => {
  const N = window.__ne, T = N.input.touch, P = N.input.paceState, c = (v) => Math.max(-1, Math.min(1, v))
  const P_EFFORT = [0.28, 0.56, 0.78, 1]
  window.__bot = {
    jump(until, max = 40) {
      const d = N.director; let t = 0, held = 0; for (; t < max; t += 1 / 60) {
        const p = d.jump; if (!p) break; const h = p.hud, s = p.state; if (until(p)) break; T.stick = true; T.x = c(-2.4 * s.r - 0.9 * s.rd); T.y = c(-2.4 * (s.p - 0.12) - 0.9 * s.pd)
        let a = false; if (h.stage === 'ready' && h.light === 2) a = held++ % 8 < 3; else if (h.phase === 'inrun' && h.stage === 'run') a = h.release ? h.eta > 0.008 : h.eta <= 0.008; else if (h.phase === 'flight') a = h.ttg <= 0.02; T.a = a; d.play.update(1 / 60); d.stage.t += 1 / 60
      } T.a = false; T.stick = false; d.advance(1 / 60); return t
    },
    race(until, max = 900) {
      const d = N.director; let t = 0; for (; t < max; t += 1 / 60) {
        const p = d.race; if (!p) break; const h = p.hud, r = p.me; if (!r || until(p)) break; T.stick = true; const C = p.course, k = (q) => C.at(C.curv, r.dist + q); let m = 0; for (let q = 4; q < 40; q += 6) if (Math.abs(k(q)) > Math.abs(m)) m = k(q)
        const want = Math.abs(m) > 0.012 ? -Math.sign(m) * 2 : 0; T.x = c((want - r.d) * 0.9 - r.vd * 0.4); T.c = r.v > Math.sqrt(5.6 / Math.max(0.002, Math.abs(m))) * 1.1 && r.v > 7; P.level = h.reserve > 0.55 ? 2 : h.reserve > 0.2 || h.total - h.dist < 200 ? 1 : 0; if (h.total - h.dist < 250 && h.reserve > 0.1) P.level = 3
        T.a = h.tuckable ? !T.c : h.scheme === 'beat' ? h.beatOn && (h.beat < 0.03 || h.beat > 0.985) : r.stroke.since >= r.stroke.length * (h.effort < P_EFFORT[P.level] ? 0.94 : 1.06) && !T.a; d.play.update(1 / 60); d.stage.t += 1 / 60
      } T.a = T.c = false; T.stick = false; d.advance(1 / 60); return t
    },
  }
})
