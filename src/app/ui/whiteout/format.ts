export function points(value: number): string {
  return Math.round(value).toLocaleString('en-US')
}

export function distance(value: number): string {
  return value >= 1000 ? `${(value / 1000).toFixed(2)} km` : `${Math.floor(value)} m`
}

export function duration(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`
}

export const MEDALS = ['Unranked', 'Bronze', 'Silver', 'Gold'] as const
