import { game } from '../state/store.ts'
import { director } from './director.ts'

export const JUMP_CAMS = [['chase', 'Verfolger'], ['side', 'Seite'], ['tv', 'Fernsehen'], ['ego', 'Helm']] as const
export const RACE_CAMS = [['chase', 'Verfolger'], ['close', 'Nah'], ['side', 'Seite'], ['front', 'Von vorn'], ['heli', 'Übersicht'], ['tv', 'Fernsehen']] as const

/** Next camera for the running scene. The choice is kept in the settings. */
export function cycleCamera() {
  const { jump, race } = director, g = game()
  if (jump) {
    const next = JUMP_CAMS[(JUMP_CAMS.findIndex(([id]) => id === jump.setup.camera) + 1) % JUMP_CAMS.length]!
    jump.setup.camera = next[0]; g.setting({ camJump: next[0] }); g.say(`Kamera: ${next[1]}`)
  } else if (race) {
    const next = RACE_CAMS[(RACE_CAMS.findIndex(([id]) => id === race.setup.camera) + 1) % RACE_CAMS.length]!
    race.setup.camera = next[0]; g.setting({ camRace: next[0] }); g.say(`Kamera: ${next[1]}`)
  }
}
