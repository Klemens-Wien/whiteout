import type { Course } from '../sim/course.ts'
import { clamp } from '../sim/math.ts'
import type { RaceView, Shot } from './raceShots.ts'

type Post = 'low' | 'crane' | 'lens' | 'bank' | 'cable'
/** Order in which the posts follow each other along the trail. */
const PROGRAMME: Post[] = ['low', 'lens', 'crane', 'bank', 'cable', 'low', 'crane', 'lens']
const EVERY = 62, PASSED = 17
/** Metres around the start and finish arch where nobody can stand beside the trail. */
const ARCH = 45
const PLACE: Record<Exclude<Post, 'cable'>, { beside: number; up: number; ahead: number }> = { low: { beside: 2.1, up: 0.85, ahead: 0 }, lens: { beside: 2.6, up: 1.7, ahead: 26 }, crane: { beside: 3.4, up: 5.6, ahead: 6 }, bank: { beside: 5.2, up: 2.4, ahead: 2 } }

/** Television direction for the race: cameramen beside the trail, a crane and a cable camera take turns. */
export class TrackCameras {
  private at = -1
  private course: Course
  private ground: (x: number, z: number) => number
  private hold = { sway: 0, lead: 0 }
  constructor(course: Course, ground: (x: number, z: number) => number) { this.course = course; this.ground = ground }
  /** Fills in the shot. rate 0 means a cut to the next post. */
  film(dist: number, view: RaceView, shot: Shot, t: number) {
    const post = Math.floor((dist - PASSED) / EVERY) + 1, cut = post !== this.at; this.at = post; const lap = this.course.length, gate = Math.abs(((post * EVERY + lap / 2) % lap) - lap / 2) < ARCH, kind = gate ? 'cable' : PROGRAMME[((post % PROGRAMME.length) + PROGRAMME.length) % PROGRAMME.length]!, side = (post * 7) % 3 === 0 ? -1 : 1, { at, sx, sz, speed } = view
    if (kind === 'cable') this.fly(view, shot, side)
    else {
      const { beside, up, ahead } = PLACE[kind], p = this.course.pos(post * EVERY + ahead, side * (this.course.spec.width / 2 + beside)); shot.pos.set(p.x, Math.max(p.h, this.ground(p.x, p.z)) + up, p.z)
      const far = shot.pos.distanceTo(at); shot.fov = clamp((kind === 'crane' ? 330 : 210) / Math.max(4, far), 11, kind === 'low' ? 58 : 46)
    }
    const lead = clamp(speed * 0.16, 0, 1.6); this.hold.lead = cut ? lead : this.hold.lead + (lead - this.hold.lead) * 0.05
    shot.look.set(at.x + sx * this.hold.lead, at.y + 0.25, at.z + sz * this.hold.lead); this.breathe(shot, t, kind); shot.rate = cut ? 0 : kind === 'cable' ? 7 : 9
  }
  private fly({ at, sx, sz, grade }: RaceView, shot: Shot, side: number) { const ahead = 6.5, right = side * 3.4; shot.pos.set(at.x + sx * ahead - sz * right, at.y + 1.9 + grade * ahead, at.z + sz * ahead + sx * right); shot.fov = 44 }
  /** A shoulder is never perfectly still: two slow waves, no shaking. */
  private breathe({ look, pos }: Shot, t: number, kind: Post) {
    const far = look.distanceTo(pos), k = far * (kind === 'crane' ? 0.0012 : kind === 'cable' ? 0.0006 : 0.0026); look.x += k * Math.sin(t * 0.9 + this.at); look.y += k * 0.8 * Math.sin(t * 1.37 + this.at * 2); look.z += k * Math.cos(t * 0.71 + this.at)
  }
}
