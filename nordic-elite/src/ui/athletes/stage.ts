import { useEffect } from 'react'
import { director } from '../../game/director.ts'
import { look } from '../../game/flow.ts'
import type { GearPart } from '../../game/gearShots.ts'
import type { Outfit } from '../../render/athlete/AthleteModel.ts'
import { suitsReady } from '../../render/athlete/suits.ts'
import type { Athlete } from '../../sim/athlete.ts'
import type { BibRole } from '../../sim/competition.ts'
import { useMenuStage } from '../home/scene.ts'

export interface OutfitView { outfit: Outfit; nation: string; bib: number; role: BibRole | 'none' | 'team' }
export const plainView = (athlete: Athlete): OutfitView => ({ outfit: 'xc', nation: athlete.nation, bib: 1, role: 'none' })
/** Glasses hide the eyes, so the first look at a person goes without them. */
export type Stance = 'portrait' | 'equipped' | 'skiing'

function optionsOf(athlete: Athlete, view: OutfitView, stance: Stance) {
  const role = view.role === 'none' || view.role === 'team' ? undefined : view.role
  const options = look({ ...athlete, nation: view.nation }, view.outfit === 'jump' ? 'jump' : 'xc', view.bib, role, view.role === 'team')
  return { ...options, ...(view.outfit === 'podium' && { outfit: 'podium' as const, bib: undefined }), bare: stance === 'portrait' }
}
interface StageView { stance?: Stance; part?: GearPart | null; /** Horizontal place on wide and on upright screens, -1 left .. 1 right. */ place?: [number, number] }
/** The chosen athlete in front of the hill, beside the panel. */
export function useAthleteStage(athlete: Athlete, view: OutfitView, { stance = 'portrait', part = null, place = [0.5, 0] }: StageView = {}) {
  useMenuStage(async () => {
    await suitsReady([view.nation]); const { show } = director; if (!show) return
    [show.side, show.tallSide] = place; show.arena(optionsOf(athlete, view, stance), JSON.stringify([athlete.id, athlete.look, view, stance]), 'front', stance === 'skiing' ? 'skiing' : 'carrying'); show.part = part
  }, [athlete, view, stance])
  useEffect(() => { if (director.show) director.show.part = part }, [part])
}
