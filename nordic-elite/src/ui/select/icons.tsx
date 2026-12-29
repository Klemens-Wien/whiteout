import type { FormatDef } from '../../data/rules.ts'
import type { Conditions } from '../../sim/wind.ts'

export type WeatherPickId = 'auto' | Conditions['weather']
const CLOUD = 'M7 17h10a3.6 3.6 0 0 0 .4-7.2A5.4 5.4 0 0 0 7 8.9 4.1 4.1 0 0 0 7 17z'
const HIGH_CLOUD = 'M7 13.5h10a3.4 3.4 0 0 0 .4-6.8A5.2 5.2 0 0 0 7 5.9a3.8 3.8 0 0 0 0 7.6z'
/** Line symbols on a 24 x 24 grid. */
const WEATHER_PATH: Record<WeatherPickId, string> = {
  auto: 'M4 7h4l8 10h4M4 17h4l2.4-3M13.6 10L16 7h4M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5',
  sun: 'M12 7.6a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  bright: 'M8.8 19h8.4a3 3 0 0 0 .3-6 4.6 4.6 0 0 0-8.8-.8A3.4 3.4 0 0 0 8.8 19zM5.1 12.6A4 4 0 1 1 11.6 8M8 2v1.4M2 8h1.4M3.8 3.8l1 1M12.2 3.8l-1 1',
  cloud: CLOUD, wind: 'M3 9h11a2.6 2.6 0 1 0-2.6-2.6M3 13h15.4a2.6 2.6 0 1 1-2.6 2.6M3 17h7.6a2.2 2.2 0 1 1-2.2 2.2',
  flurry: `${HIGH_CLOUD}M9 17.6v.1M14.6 18.6v.1`, snow: `${HIGH_CLOUD}M7.4 17v.1M12 18v.1M16.6 17v.1M9.7 20.6v.1M14.3 20.6v.1`,
  storm: `${HIGH_CLOUD}M9.6 16.4L7 20.6M13.6 16.4L11 20.6M17.6 16.4L15 20.6`, fog: 'M4 7h16M6.5 11h13.5M4 15h13M7.5 19H20',
  dusk: 'M3 18h18M6.6 18a5.4 5.4 0 0 1 10.8 0M12 7V4M4.6 10.6L3 9M19.4 10.6L21 9M8 21.5h8', night: 'M5 21l4-9M19 21l-4-9M6.5 5.5l5 2.4v4l-5 .6zM17.5 5.5l-5 2.4v4l5 .6z',
}
export const WeatherIcon = ({ id }: { id: WeatherPickId }) => <svg className="ic" viewBox="0 0 24 24" aria-hidden="true"><path d={WEATHER_PATH[id]} /></svg>

/** Athlete in flight over long skis, and a skier in full stride: the two halves of the sport. */
const JUMPER = 'M4 26.5L27 13M9.5 21.5L18 13.6l5-1.2M18 13.6l-7.4 1.2M25.4 11.6a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8z'
const SKIER = 'M3 28h13M17 25.5l12-3.4M16.4 9.4L13 17l5 3.4 1 5.2M13 17l-3.6 4.4L8 27.6M16.4 9.4l3.4 4.4 5-.6M24.8 13.2L28 24M15.6 11l-5.4 1.2L4 21.6M19.6 7.2a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'
const Part = ({ d, count }: { d: string; count: number }) => <span className="fpart"><svg className="ic" viewBox="0 0 32 32" aria-hidden="true"><path d={d} /></svg>{count > 1 && <b>×{count}</b>}</span>
/** Order and number of jumps and races as a row of symbols. */
export function FormatSketch({ format }: { format: FormatDef }) {
  const jump = <Part key="jump" d={JUMPER} count={format.jumps * format.team} />, race = <Part key="race" d={SKIER} count={format.id === 'elimination' ? 3 : format.team} />, parts = [format.jumps > 0 && jump, format.races.m.length > 0 && race]
  return <span className="fsketch">{format.first === 'jump' ? parts : parts.reverse()}</span>
}
