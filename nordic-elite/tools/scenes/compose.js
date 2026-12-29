// Runs in the page of the dev server with ?test. Puts athletes into a loaded venue and returns the picture as a data URL.
// shot: { venue, part, weather, hour, frame: 'course' | 'hill', at, cast: [{ who, gear, bib, opt, pos: [left, up, ahead], yaw, pitch, roll, pose }], cam: { pos, look, fov, blur } }
// `at` is the distance on the race loop (frame course), from the take-off (hill) or from the edge of the table up the inrun (inrun). Everything else is measured from there in metres.
window.__scene = async (shot) => {
  const [{ venueById, rollConditions }, { look }, { roster }, { suitsReady }, poses, { carrying }, { AthleteModel }] = await Promise.all(['data/venues', 'game/flow', 'state/store', 'render/athlete/suits', 'render/athlete/pose', 'render/athlete/carry', 'render/athlete/AthleteModel'].map((m) => import(`/src/${m}.ts`)))
  const { director } = window.__ne, venue = venueById(shot.venue), day = rollConditions(venue, 7), stage = director.stage, V = stage.camera.position.constructor, UP = new V(0, 1, 0)
  const sky = [shot.venue, shot.part, shot.weather, shot.hour].join()
  if (window.__sky !== sky) await director.venue(venue, { ...day, weather: shot.weather ?? 'sun', hour: shot.hour ?? 12, tempC: Math.min(-3, day.tempC), wind: { mean: 0.8, gust: 0.5, cross: 0.4 } }, shot.part ?? 'race')
  window.__sky = sky
  const show = director.show; show.hide(); show.key = 'scene'; director.advance(1.5, 1 / 10); show.group.removeFromParent()
  if (shot.podium) {
    const winners = shot.podium.map((last) => roster().find((a) => a.last === last)); await suitsReady(winners.map((a) => a.nation))
    show.hide(); show.podium(winners.map((a) => look(a, 'jump', 1)), winners.map((a) => a.nation)); show.side = 0
    director.advance(shot.seconds ?? 9, 1 / 15); const url = stage.gl.domElement.toDataURL('image/png'); show.hide(); return url
  }
  const scene = stage.venue, geo = scene.geo, hill = scene.hills[shot.hill ?? 0], course = geo.courses[shot.course ?? 0]
  const placeOnHill = ([left, up, ahead]) => { const z = shot.at + ahead; return hill.localToWorld(new V(left, hill.placed.hill.landY(Math.max(0, z)) + up, z)) }
  const placeOnInrun = ([left, up, ahead]) => { const q = hill.placed.hill.inrun(shot.at + ahead); return hill.localToWorld(new V(left, q.y + up, q.x)) }
  const placeOnCourse = ([left, up, ahead]) => { const p = course.pos(shot.at + ahead, left); return new V(p.x, p.h + up, p.z) }
  const onHill = shot.frame !== 'course', place = { hill: placeOnHill, inrun: placeOnInrun, course: placeOnCourse }[shot.frame], heading = (ahead) => (onHill ? hill.rotation.y : course.pos(shot.at + ahead, 0).heading)
  const slope = ([, up, ahead]) => (shot.frame === 'inrun' ? hill.placed.hill.inrun(shot.at + ahead).angle : shot.frame === 'hill' && up < 0.5 ? hill.placed.hill.landAngle(Math.max(0, shot.at + ahead)) : 0)
  hill?.updateMatrixWorld()
  const find = (who) => { const [last, n = 1] = who.split('#'), athlete = roster().filter((a) => a.last === last)[n - 1]; if (!athlete) throw new Error(`unknown athlete ${who}`); return athlete }
  await suitsReady(shot.cast.map((c) => find(c.who).nation))
  const people = shot.cast.map((c) => {
    const athlete = find(c.who)
    const model = new AthleteModel({ ...look(athlete, c.gear ?? 'xc', c.bib ?? 1, c.role, c.team), ...(c.opt ?? {}) }); model.rotation.order = 'YXZ'
    const pose = c.opt?.carry ? (t) => carrying(c.opt.carry, t) : new Function('P', `return (t) => (${c.pose ?? 'P.stand(t)'})`)(poses)
    model.position.copy(place(c.pos)); model.rotation.set((c.pitch ?? 0) + slope(c.pos), heading(c.pos[2]) + (c.yaw ?? 0), c.roll ?? 0); scene.scene.add(model)
    for (let i = 0; i < 40; i++) model.update(pose(1.7 + i / 60), 1 / 60, 30)
    return model
  })
  const base = shot.cam.free ? null : place(shot.cam.pos), look3 = place(shot.cam.look)
  stage.focus.copy(place(shot.focus ?? shot.cast[0]?.pos ?? shot.cam.look)); stage.shadowRadius = shot.shadow ?? 14; scene.portrait = shot.lamp ? new V(...shot.lamp).applyAxisAngle(UP, heading(0)).normalize() : null
  stage.shift = { wide: 0, tall: 0 }; stage.aim({ pos: base, look: look3, fov: shot.cam.fov ?? 34, blur: shot.cam.blur ?? 1.2 }, 0, 0)
  if (shot.spray) for (const [left, up, ahead, speed, count] of shot.spray) { const p = place([left, up, ahead]), h = heading(ahead); for (let i = 0; i < 6; i++) { scene.spray.emit(p.x, p.y, p.z, Math.sin(h) * speed, 1.2 + i * 0.2, Math.cos(h) * speed, 2.4, count, 0.42); scene.spray.update(1 / 45, stage.t + i / 45, stage.height, false) } }
  stage.render(1e-4)
  const url = stage.gl.domElement.toDataURL('image/png')
  for (const m of people) m.removeFromParent()
  for (const m of window.__cast ?? []) m.dispose()
  window.__cast = people; scene.portrait = null
  return url
}
