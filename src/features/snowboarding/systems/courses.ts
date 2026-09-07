import type { Course, MapId } from './types'

export const COURSES: Course[] = [
  { id: 'alpine', name: 'Alpine Rush', subtitle: 'THE PERFECT FIRST LINE', description: 'Sunlit corduroy. Friendly kickers. One very good reason to send it.', tag: 'PARK / ALL LEVELS', length: 1800, slope: .22, seed: 101, sky: '#72b6dc', fog: '#c6e0ef', snow: '#e3eff8', accent: '#ff6c38', sun: '#fff1d2', targets: [3000, 9000, 18000] },
  { id: 'bluehour', name: 'Blue Hour', subtitle: 'AFTER THE LAST CHAIR', description: 'Ride the twilight. Link towering halfpipes, rails and moonlit jumps.', tag: 'SUPERPIPE / INTERMEDIATE', length: 2400, slope: .20, seed: 202, sky: '#516995', fog: '#adabc9', snow: '#ccdbef', accent: '#c0adff', sun: '#ffc4c9', targets: [4500, 12000, 24000] },
  { id: 'blackdiamond', name: 'Black Diamond', subtitle: 'GO BIG. STAY UPRIGHT.', description: 'Steep drops, massive airtime and a wild line through the high country.', tag: 'BIG AIR / EXPERT', length: 2800, slope: .30, seed: 303, sky: '#d99576', fog: '#e6c1b1', snow: '#efdfdb', accent: '#ffd375', sun: '#ffe1b0', targets: [5000, 15000, 30000] },
  { id: 'infinite', name: 'The Infinite', subtitle: 'NO FINISH LINE. NO LIMITS.', description: 'An endless mountain unfolds beneath your board. Choose a direction. Get lost.', tag: 'OPEN WORLD / ENDLESS', length: 0, slope: .23, seed: 777, sky: '#77aebf', fog: '#c8e1df', snow: '#e2eee7', accent: '#a9ecd1', sun: '#ffe9c6', targets: [6000, 18000, 40000] },
]

export function getCourse(map: MapId): Course {
  return COURSES.find(course => course.id === map) ?? COURSES[0]
}
