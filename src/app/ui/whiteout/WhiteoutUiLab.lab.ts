import type { DevLab } from '../../../shared/lib/devLab'

export const devLab: DevLab = {
  category: 'meta',
  description: 'Inspect the production mountain menu, HUD, touch controls and run dialogs with fixed ride data.',
  id: 'whiteout-ui',
  load: async () => ({ default: (await import('./WhiteoutUiLab')).WhiteoutUiLab }),
  title: 'WHITEOUT interface',
}
