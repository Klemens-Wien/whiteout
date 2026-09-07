import type { DevLab } from '../../../shared/lib/devLab'

export const devLab: DevLab = {
  category: 'character', id: 'snowboarder', title: 'WHITEOUT rider',
  description: 'Inspect the reviewed Blender snowboarder, articulation, materials and board contact at real scale.',
  load: async () => ({ default: (await import('./SnowboarderLab')).SnowboarderLab }),
}
