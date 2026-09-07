import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { gameStore } from './gameStore'
import { useGameInput } from './useGameInput'

vi.mock('./audioEngine', () => ({ gameAudio: { start: vi.fn(), pause: vi.fn(), settings: vi.fn(), update: vi.fn(), finish: vi.fn(), dispose: vi.fn() } }))

function InputFixture() {
  useGameInput()
  return <section role="dialog"><button>Dialog action</button></section>
}

beforeEach(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  gameStore.start('alpine', 101)
})

afterEach(() => cleanup())

describe('game keyboard focus', () => {
  it('leaves dialog shortcuts and Space activation to the dialog', () => {
    const screen = render(<InputFixture />)
    const button = screen.getByRole('button')
    gameStore.tick(0.1)
    const elapsed = gameStore.getRider().elapsed
    fireEvent.keyDown(button, { code: 'KeyR' })
    expect(gameStore.getRider().elapsed).toBe(elapsed)
    fireEvent.keyDown(button, { code: 'Escape' })
    expect(gameStore.getSnapshot().phase).toBe('playing')
    fireEvent.keyDown(button, { code: 'Space' })
    fireEvent.keyUp(button, { code: 'Space' })
    gameStore.tick(1 / 60)
    expect(gameStore.getRider().grounded).toBe(true)
  })

  it('still delivers keyboard jump edges outside the dialog', () => {
    render(<InputFixture />)
    fireEvent.keyDown(window, { code: 'Space' })
    fireEvent.keyUp(window, { code: 'Space' })
    gameStore.tick(1 / 60)
    expect(gameStore.getRider().grounded).toBe(false)
    fireEvent.keyDown(window, { code: 'Escape' })
    expect(gameStore.getSnapshot().phase).toBe('paused')
    fireEvent.keyDown(window, { code: 'Escape' })
    expect(gameStore.getSnapshot().phase).toBe('playing')
  })
})
