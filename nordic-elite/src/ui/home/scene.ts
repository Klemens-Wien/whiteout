import { useEffect, useState } from 'react'
import { venueById, rollConditions, type Venue } from '../../data/venues.ts'
import { director } from '../../game/director.ts'
import { look } from '../../game/flow.ts'
import { myAthlete } from '../../game/quick.ts'
import { suitsReady } from '../../render/athlete/suits.ts'
import type { Athlete } from '../../sim/athlete.ts'
import type { Conditions } from '../../sim/wind.ts'
import { game, useGame } from '../../state/store.ts'
import { useBackdrop } from '../backdrop/Backdrop.tsx'

/** Calm winter weather for every scene behind a menu. */
export function menuDay(venue: Venue, weather: 'sun' | 'dusk' | 'night' = 'sun'): Conditions {
  const day = rollConditions(venue, 7)
  return { ...day, weather, hour: weather === 'sun' ? 14 : 15, tempC: Math.min(-3, day.tempC), wind: { mean: 0.6, gust: 0.5, cross: 0.4 } }
}
export const heroAthlete = (): Athlete => game().save.career?.athlete ?? myAthlete()

const KULM = venueById('kulm'), NIGHT = menuDay(KULM, 'night')
const standing = () => director.at(KULM, 'jump') && director.stage!.venue!.conditions === NIGHT
/** The floodlit flying hill: stage of the start page and of every athlete viewer. Loads once and then stays. */
export async function openMenuStage(): Promise<boolean> {
  if (!standing()) await director.preview(KULM, NIGHT, 'jump')
  return !!director.show && standing()
}
/** True once the hill stands and `prepare` has put the scene together. Until then a picture of the same place is shown. */
export function useMenuStage(prepare: () => Promise<unknown> | void, inputs: unknown[], wanted = true): void {
  const ready = useGame((s) => s.ready), [live, setLive] = useState(false)
  useBackdrop(!wanted ? undefined : live ? null : 'career', 'open')
  useEffect(() => {
    let here = true
    const open = async () => { if (!ready || !wanted || !(await openMenuStage()) || !here) return; await prepare(); if (here && !live) { director.prime(); setLive(true) } }
    void open(); return () => { here = false }
  }, [ready, ...inputs])
}
/** Start page: the own athlete walks up to the hill. */
export async function showOwnAthlete() {
  const own = heroAthlete(), career = game().save.career; await suitsReady([own.nation])
  if (game().screen === 'home') director.show?.arena(look(own, 'jump', career?.bib ?? 1), `${own.id}${career?.helmet}${career?.bib}`, 'back')
}
