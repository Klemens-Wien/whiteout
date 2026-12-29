import { game, useGame, type Screen } from '../state/store.ts'

/** Pages that lead to others, from the top down. "Back" returns to the page of a higher level that opened the current one. */
const LEVEL: Partial<Record<Screen, number>> = { home: 0, modes: 1, comps: 2, venues: 2 }
const levelOf = (screen: Screen) => LEVEL[screen] ?? 3
const opener = new Map<Screen, [Screen, string]>()

useGame.subscribe((now, old) => { if (now.screen !== old.screen && levelOf(old.screen) < levelOf(now.screen)) opener.set(now.screen, [old.screen, old.tab]) })
export const goUp = () => { const { screen, go } = game(); go(...(opener.get(screen) ?? (['home', ''] as const))) }
