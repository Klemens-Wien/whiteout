import { useState } from 'react'
import { FORMATS, type FormatId } from '../data/rules.ts'
import { venueById } from '../data/venues.ts'
import { emit } from '../game/events.ts'
import { startQuick } from '../game/quick.ts'
import type { CupId } from '../sim/season.ts'
import { useGame } from '../state/store.ts'
import { goUp } from './backTo.ts'
import { FORMAT_STORY } from './gallery/formats.ts'
import { PlaceGallery } from './gallery/PlaceGallery.tsx'
import { Btn, Page, Seg, WEATHER } from './kit.tsx'
import { AthletePick, ClassPick, LENGTHS, LEVELS } from './select/common.tsx'
import { FormatCards, distanceText } from './select/FormatCards.tsx'
import type { WeatherPickId } from './select/icons.tsx'
import { WeatherCards } from './select/WeatherCards.tsx'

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
  if (step === 'place') return <PlaceStep choice={choice} up={up} />
  return <Page title="Schneller Wettbewerb" art={`place:${venue.id}`} tabs={{ v: step, items: STEPS, set: (t) => go('quick', t) }} foot={<>
    <p className="summary grow"><b>{venue.place}, HS {hill.hs}</b><small>{format.name}, {distanceText(format, { gender, length, venue })}, {weather}</small></p>
    {next && <Btn on={() => go('quick', next[0])}>Weiter</Btn>}<Btn pri id="start" on={() => void startQuick(choice)}>Zum Wettbewerb</Btn></>}>
    {step === 'event' && <div className="stack"><FormatCards value={choice.format} set={(id) => up({ format: id })} raced={{ gender, length, venue }} /><WeatherCards value={choice.weather} set={(id) => up({ weather: id })} /></div>}
    {step === 'field' && <FieldStep cup={choice.cup} up={up} />}
  </Page>
}

/** The place as a full picture; places with two hills offer both beside the buttons. */
function PlaceStep({ choice, up }: { choice: Choice; up: (p: Partial<Choice>) => void }) {
  const go = useGame((s) => s.go), { hills } = venueById(choice.venue)
  const hillPick = hills.length > 1 && <div className="chips" role="group" aria-label="Schanze">{hills.map((hill, i) => <button type="button" key={hill.name} className={i === choice.hill ? 'on' : ''} aria-pressed={i === choice.hill} onClick={() => { emit('click'); up({ hill: i }) }}>HS {hill.hs}</button>)}</div>
  return <PlaceGallery title={`${FORMAT_STORY[choice.format].name ?? FORMATS[choice.format].name}: Ort wählen`} value={choice.venue} pick={(venue) => up({ venue: venue.id, hill: 0 })} back={goUp} extra={hillPick}
    actions={() => [{ label: 'Weiter', on: () => go('quick', 'event') }, { label: 'Zum Wettbewerb', id: 'start', on: () => void startQuick(choice) }]} />
}
function FieldStep({ cup, up }: { cup: CupId; up: (p: Partial<Choice>) => void }) {
  const settings = useGame((s) => s.save.settings), setting = useGame((s) => s.setting), gender = useGame((s) => s.save.quick.gender)
  return <div className="cols"><section className="stack"><ClassPick /><AthletePick g={gender} />
    <Seg label="Starterfeld" v={cup} set={(id) => up({ cup: id })} items={[['world', 'Weltelite'], ['junior', 'Junioren'], ['nation', 'Nationale Meisterschaft']]} /></section>
  <section className="stack"><Seg label="Gegner" v={settings.level} set={(level) => setting({ level })} items={LEVELS} />
    <Seg label="Renndistanz" v={settings.length} set={(length) => setting({ length })} items={LENGTHS} />
    <Seg label="Größe des Feldes" v={settings.field} set={(field) => setting({ field })} items={[[12, '12'], [20, '20'], [30, '30'], [40, '40']]} /></section></div>
}
