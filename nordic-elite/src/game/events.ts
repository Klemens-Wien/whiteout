/** Small typed event bus between scenes, audio and interface. */
export type GameEvent = 'green' | 'start' | 'push' | 'edge' | 'land' | 'crash' | 'score' | 'gun' | 'beat' | 'pole' | 'stroke' | 'finish' | 'split' | 'overtake' | 'fall' | 'perfect' | 'hasty' | 'click' | 'lap' | 'ceremony' | 'spent'
type Fn = (e: GameEvent, v?: number) => void
const subs = new Set<Fn>()
export const emit = (e: GameEvent, v?: number) => { for (const f of subs) f(e, v) }
export const onEvent = (f: Fn) => { subs.add(f); return () => { subs.delete(f) } }
