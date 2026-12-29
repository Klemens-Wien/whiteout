import { emit } from '../../game/events.ts'

/** Value between two big buttons, for changes with one thumb. */
export function Stepper({ label, value, show, set, range }: { label: string; value: number; show: string; set: (v: number) => void; range: { min: number; max: number; step?: number } }) {
  const step = range.step ?? 1, go = (by: number) => { emit('click'); set(Math.max(range.min, Math.min(range.max, Math.round((value + by) / step) * step))) }
  return <div className="stepper" role="group" aria-label={label}>
    <button type="button" aria-label={`${label} verringern`} disabled={value <= range.min} onClick={() => go(-step)}>−</button>
    <span><small>{label}</small><b>{show}</b></span>
    <button type="button" aria-label={`${label} erhöhen`} disabled={value >= range.max} onClick={() => go(step)}>+</button>
  </div>
}
