import type { DevLab } from '../../../shared/lib/devLab'

export const devLab: DevLab = {
  category: 'world', id: 'snow-mountain', title: 'WHITEOUT mountain',
  description: 'Inspect the production snow terrain, park features and mountain atmosphere before mounting the HUD.',
  load: async () => ({ default: (await import('./SnowMountainLab')).SnowMountainLab }),
}
