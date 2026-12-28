/** State of all devices together. a: push, b: second button, c: brake. */
export interface Controls { x: number; y: number; a: boolean; b: boolean; c: boolean; pace: number; look: number }
export const PACES = [0.28, 0.56, 0.78, 1] as const
