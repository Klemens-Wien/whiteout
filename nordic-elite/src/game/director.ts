import type { Venue } from '../data/venues.ts'
import { QUALITY, type Quality } from '../render/world/VenueScene.ts'
import type { Stage } from '../render/Stage.ts'
import type { Part } from '../render/world/realgeo.ts'
import type { Conditions } from '../sim/wind.ts'
import { game } from '../state/store.ts'
import { JumpPlay } from './JumpPlay.ts'
import { RacePlay } from './RacePlay.ts'
import { Showcase } from './Showcase.ts'

/** Picks the graphics level for this device. Phones start in the middle; the resolution then follows the frame time. */
export function autoQuality(): Quality['id'] {
  const n = navigator as Navigator & { deviceMemory?: number }, touch = matchMedia('(pointer: coarse)').matches, cores = n.hardwareConcurrency ?? 4
  if ((n.deviceMemory ?? 8) <= 3 || cores <= 3) return 'low'; if (touch) return 'medium'; return cores >= 8 ? 'high' : 'medium'
}
export const pickQuality = (): Quality => { const s = game().save.settings, id = s.quality === 'auto' ? autoQuality() : s.quality, q = QUALITY[id]; return s.shadows ? q : { ...q, shadow: 0 } }

/** Owns the renderer side: one venue, and on top either the showcase behind menus or a running scene. */
class Director {
  stage: Stage | null = null; show: Showcase | null = null; play: JumpPlay | RacePlay | null = null
  private listeners = new Set<(dt: number) => void>(); private skip = 0; private carry = 0; private req = 0
  onQuality: ((q: Quality) => void) | null = null
  /** Test mode: time only moves through `advance`. */
  manual = false
  /** A menu picture hides the whole scene: time and drawing stop until it is visible again. */
  covered = false
  advance(sec: number, step = 1 / 60) { for (let t = 0; t < sec - 1e-6; t += step) { if (this.play) this.play.update(step); else this.show?.update(step); if (this.stage) this.stage.t += step } this.stage?.render(1e-4); for (const f of this.listeners) f(step) }
  /** Draws the menu scene once while a picture still covers it, so that the first visible frame does not stall. */
  prime() { if (!this.stage?.venue || this.play) return; this.show?.update(1 / 60); this.stage.render(1e-4) }
  attach(s: Stage) { this.stage = s; this.show = new Showcase(s) }
  onFrame(f: (dt: number) => void) { this.listeners.add(f); return () => { this.listeners.delete(f) } }
  /** Loads a venue behind a progress screen. Returns false when a newer request has replaced this one. */
  venue(v: Venue, c: Conditions, part: Part = 'race', text = v.real ? `${v.place}, ${part === 'jump' ? 'Schanze' : 'Langlaufstadion'}` : v.name): Promise<boolean> { return this.loadVenue(v, c, part, { text, venue: v.id }) }
  /** Loads a venue beside an open menu page. */
  preview(v: Venue, c: Conditions, part: Part): Promise<boolean> { return this.loadVenue(v, c, part, { text: v.place, beside: true }) }
  private async loadVenue(v: Venue, c: Conditions, part: Part, notice: { text: string; venue?: string; beside?: boolean }): Promise<boolean> {
    const st = this.stage; if (!st) return false; const id = ++this.req, g = game(), q = pickQuality(), same = this.at(v, part)
    if (!same) { this.show?.hide(); g.set({ loading: { f: 0.02, ...notice } }); await new Promise((r) => setTimeout(r, 30)) }
    try { this.onQuality?.(q); await st.load(v, c, q, (f) => { if (id === this.req && !same) game().set({ loading: { f, ...notice } }) }, part) } catch (e) { game().set({ error: `Der Austragungsort konnte nicht geladen werden. ${(e as Error).message}`, loading: null }); return false }
    if (id !== this.req) return false; game().set({ loading: null }); return true
  }
  /** Is this part of the venue on screen already? */
  at(v: Venue, part: Part) { const s = this.stage?.venue; return !!s && s.geo.venue.id === v.id && (!v.real || s.part === part) && this.stage!.quality.id === pickQuality().id }
  start(p: JumpPlay | RacePlay) { this.stop(); this.show?.hide(); this.play = p }
  stop() { this.play?.dispose(); this.play = null }
  get jump() { return this.play instanceof JumpPlay ? this.play : null }
  get race() { return this.play instanceof RacePlay ? this.play : null }
  frame(dt: number) {
    const st = this.stage; if (!st || this.manual) return
    if (game().save.settings.saver) { this.carry += dt; if ((this.skip ^= 1)) return; dt = this.carry; this.carry = 0 }        // half the frame rate saves battery
    dt = Math.min(dt, 0.1)
    if (this.covered && !this.play) { for (const f of this.listeners) f(dt); return }
    if (st.venue) { if (this.play) this.play.update(dt); else this.show?.update(dt) }
    st.render(this.play?.paused ? 0 : dt); for (const f of this.listeners) f(dt)
  }
}
export const director = new Director()
