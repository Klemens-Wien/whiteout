import { nationByCode } from '../data/nations.ts'
import type { BibRole } from '../sim/competition.ts'
import type { BibStyle } from '../render/athlete/materials.ts'

/**
 * Start number bibs. Yellow for the overall leader, blue for the best jumper, red for the best skier: colours and the
 * priority of yellow as in the FIS Nordic Combined World Cup rules and marketing guide (docs/ATHLETES.md). Artwork is our own.
 */
export const BIB: Record<BibRole, { color: string; ink: string; band: string; tag: string; label: string }> = {
  leader: { color: '#f7c600', ink: '#14171b', band: '#14171b', tag: 'LEADER', label: 'Gesamtführung' },
  jumper: { color: '#1c62c4', ink: '#ffffff', band: '#0c2c5e', tag: 'BEST JUMPER', label: 'Bester Springer' },
  skier: { color: '#cf2030', ink: '#ffffff', band: '#6d0f19', tag: 'BEST SKIER', label: 'Bester Läufer' },
}
export function bibStyle(nation: string, role?: BibRole, team = false): BibStyle {
  const n = nationByCode(nation), base = { code: n.code, flag: n.flag }
  if (role) { const { color, ink, band, tag } = BIB[role]; return { ...base, color, ink, band, tag } }
  // team events: the lower band takes the national colour and shows the country name
  return team ? { ...base, band: n.kit.jump[1] === '#f3f4f6' || n.kit.jump[1] === '#f4f5f6' || n.kit.jump[1] === '#f3f5f7' ? n.kit.jump[0] : n.kit.jump[1], tag: n.name.toUpperCase() } : base
}
