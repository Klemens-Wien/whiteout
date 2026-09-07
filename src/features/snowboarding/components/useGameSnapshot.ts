import { useSyncExternalStore } from 'react'
import { gameStore } from './gameStore'

export function useGameSnapshot() {
  return useSyncExternalStore(gameStore.subscribe, gameStore.getSnapshot, gameStore.getSnapshot)
}
