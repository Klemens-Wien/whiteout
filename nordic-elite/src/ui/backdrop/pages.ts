import type { Screen } from '../../state/store.ts'
import type { Art } from './Backdrop.tsx'

/** Picture behind every page that has no live scene of its own. */
export const PAGE_ART: Partial<Record<Screen, Art>> = {
  modes: 'career', comps: 'gundersen', quick: 'jump', series: 'worldcup', training: 'training', athletes: 'team', ranks: 'final', stats: 'champ',
  settings: 'own', help: 'xc', controls: 'mass', tutorial: 'training', room: 'sprint', venues: 'place:kulm', event: 'gundersen', career: 'career', create: 'single',
}
