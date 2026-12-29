/** Remembers which setup screen asked for an athlete, so that choosing one leads back there. */
const SETUP_SCREENS = ['home', 'quick', 'comps', 'series', 'training'] as const
export type SetupScreen = (typeof SETUP_SCREENS)[number]

let last: SetupScreen = 'quick', tab = ''
/** Screen and tab to return to. */
export const lastSetup = (): [SetupScreen, string] => [last, tab]
export const keepSetupTab = (current: string) => { tab = current }
export function rememberSetup(screen: string) {
  const match = SETUP_SCREENS.find((s) => s === screen)
  if (match) last = match
}
