import { useState } from 'react'
import { FORMATS, type FormatId } from '../data/rules.ts'
import { venueById, type Venue } from '../data/venues.ts'
import { startQuick } from '../game/quick.ts'
import type { CupId } from '../sim/season.ts'
import { fmtNum } from '../sim/trial.ts'
import { useGame } from '../state/store.ts'
import { Btn, Facts, Page, Seg, WEATHER } from './kit.tsx'
import { AthletePick, ClassPick, LENGTHS, LEVELS } from './select/common.tsx'
import { FormatCards, distanceText } from './select/FormatCards.tsx'
import { HillCards } from './select/HillCards.tsx'
import type { WeatherPickId } from './select/icons.tsx'
import { PlacePicker } from './select/PlacePicker.tsx'
import { WeatherCards } from './select/WeatherCards.tsx'
import { loopOf } from './VenueSketch.tsx'

interface Choice { venue: string; hill: number; format: FormatId; weather: WeatherPickId; cup: CupId }
let memory: Choice = { venue: 'ruka', hill: 0, format: 'gundersen', weather: 'auto', cup: 'world' }
/** Fills the page in advance, for example from the page of a venue. */
export const preset = (p: Partial<Choice>) => { memory = { ...memory, ...p } }
/** The Kulm was flown in the Compact format, 27 February 2026. */
const USUAL: Partial<Record<string, FormatId>> = { kulm: 'compact' }
export const usualFormat = (venue: string): Partial<Choice> => { const format = USUAL[venue]; return format ? { format } : {} }

type Step = 'place' | 'event' | 'field'
const STEPS: [Step, string][] = [['place', 'Ort und Schanze'], ['event', 'Format und Wetter'], ['field', 'Athlet und Gegner']]

export function Quick() {
  const step = ((useGame((s) => s.tab) as Step) || 'place'), go = useGame((s) => s.go), length = useGame((s) => s.save.settings.length), gender = useGame((s) => s.save.quick.gender)
  const [choice, setChoice] = useState(memory), up = (p: Partial<Choice>) => { memory = { ...choice, ...p }; setChoice(memory) }
  const venue = venueById(choice.venue), hill = venue.hills[choice.hill]!, format = FORMATS[choice.format], next = STEPS[STEPS.findIndex(([id]) => id === step) + 1]
  const weather = choice.weather === 'auto' ? 'Zufallswetter' : WEATHER[choice.weather]
  return <Page title="Schneller Bewerb" tabs={{ v: step, items: STEPS, set: (t) => go('quick', t) }} foot={<>
    <p className="summary grow"><b>{venue.place}, HS {hill.hs}</b><small>{format.name}, {distanceText(format, { gender, length, venue })}, {weather}</small></p>
    {next && <Btn on={() => go('quick', next[0])}>Weiter</Btn>}<Btn pri id="start" on={() => void startQuick(choice)}>Zum Wettbewerb</Btn></>}>
    {step === 'place' && <PlaceStep venue={venue} hill={choice.hill} up={up} />}
    {step === 'event' && <div className="stack"><FormatCards value={choice.format} set={(id) => up({ format: id })} raced={{ gender, length, venue }} /><WeatherCards value={choice.weather} set={(id) => up({ weather: id })} /></div>}
    {step === 'field' && <FieldStep cup={choice.cup} up={up} />}
  </Page>
}

function PlaceStep({ venue, hill, up }: { venue: Venue; hill: number; up: (p: Partial<Choice>) => void }) {
  const loop = loopOf(venue)
  return <div className="stack">
    <PlacePicker value={venue.id} pick={(v) => up({ venue: v.id, hill: 0, ...usualFormat(v.id) })} />
    <div className="cols"><HillCards venue={venue} value={hill} set={(index) => up({ hill: index })} />
      <section className="stack"><p>{venue.blurb}</p><Facts list={[['Seehöhe', `${venue.altitude} m`], ['Runde', `${fmtNum(loop.length / 1000, 2).replace(/0$/, '')} km`], ['Anstieg', `${Math.round(loop.climb)} m`]]} /></section></div>
  </div>
}
function FieldStep({ cup, up }: { cup: CupId; up: (p: Partial<Choice>) => void }) {
  const settings = useGame((s) => s.save.settings), setting = useGame((s) => s.setting), gender = useGame((s) => s.save.quick.gender)
  return <div className="cols"><section className="stack"><ClassPick /><AthletePick g={gender} />
    <Seg label="Starterfeld" v={cup} set={(id) => up({ cup: id })} items={[['world', 'Weltelite'], ['junior', 'Junioren'], ['nation', 'Nationale Meisterschaft']]} /></section>
  <section className="stack"><Seg label="Gegner" v={settings.level} set={(level) => setting({ level })} items={LEVELS} />
    <Seg label="Renndistanz" v={settings.length} set={(length) => setting({ length })} items={LENGTHS} />
    <Seg label="Größe des Feldes" v={settings.field} set={(field) => setting({ field })} items={[[12, '12'], [20, '20'], [30, '30'], [40, '40']]} /></section></div>
}
