import { emit } from '../../game/events.ts'
import { WEATHER } from '../kit.tsx'
import { WeatherIcon, type WeatherPickId } from './icons.tsx'

const ORDER = Object.keys(WEATHER) as Exclude<WeatherPickId, 'auto'>[]
/** Weather as symbols. `random` adds the choice that leaves the day to the climate of the place. */
export function WeatherCards({ value, set, random = true }: { value: WeatherPickId; set: (weather: WeatherPickId) => void; random?: boolean }) {
  const items: [WeatherPickId, string][] = [...(random ? [['auto', 'Zufall'] as [WeatherPickId, string]] : []), ...ORDER.map((id): [WeatherPickId, string] => [id, WEATHER[id]])]
  return <div className="field"><span className="lab">Wetter</span><div className="weathers" role="group" aria-label="Wetter">
    {items.map(([id, name]) => <button type="button" key={id} className={id === value ? 'on' : ''} aria-pressed={id === value} onClick={() => { emit('click'); set(id) }}><WeatherIcon id={id} /><span>{name}</span></button>)}
  </div></div>
}
