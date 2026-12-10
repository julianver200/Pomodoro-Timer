import { act, fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import App from './App'
import { STORAGE_KEY } from './lib/storage'
import { DEFAULT_SETTINGS } from './settings/settings'
import { createInitialState } from './timer/engine'

vi.mock('./lib/alerts', async (load) => ({ ...(await load<typeof import('./lib/alerts')>()), playChime: vi.fn(), playTick: vi.fn(), playClick: vi.fn() }))
const alerts = await import('./lib/alerts')

const NOW = new Date(2026, 11, 10, 9).getTime()
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

const seed = (settings: object, endsAt: number) =>
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      v: 2,
      settings: { ...DEFAULT_SETTINGS, ...settings },
      tasks: [],
      timer: { ...createInitialState(DEFAULT_SETTINGS, NOW), status: 'running', endsAt },
    }),
  )

test('a finished session plays the chosen chime at the chosen volume (AC-11)', () => {
  seed({ chime: 3, volume: 40 }, NOW + 1000)
  render(<App />)
  act(() => vi.advanceTimersByTime(1500))
  expect(alerts.playChime).toHaveBeenCalledWith(3, 40)
})

test('with sound off, nothing plays at the end', () => {
  seed({ sound: false, chime: 2 }, NOW + 1000)
  render(<App />)
  act(() => vi.advanceTimersByTime(1500))
  expect(alerts.playChime).not.toHaveBeenCalled()
})

test('ticking during a running focus session, when turned on (AC-12)', () => {
  seed({ tick: true, volume: 50 }, NOW + 60_000)
  render(<App />)
  act(() => vi.advanceTimersByTime(3000))
  expect(alerts.playTick).toHaveBeenCalledWith(50)
})

describe('click sounds', () => {
  const idle = (settings: object) => seed(settings, NOW + 60_000)

  test('pressing a button or a checkbox label pops at the chosen volume', () => {
    idle({ volume: 40 })
    render(<App />)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Skip' }))
    expect(alerts.playClick).toHaveBeenCalledWith(40)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Settings' }))
    expect(alerts.playClick).toHaveBeenCalledTimes(2)
  })

  test('pressing plain text or the page does not', () => {
    idle({})
    render(<App />)
    fireEvent.pointerDown(document.body)
    fireEvent.pointerDown(screen.getByRole('timer'))
    expect(alerts.playClick).not.toHaveBeenCalled()
  })

  test('Enter or Space on a focused button pops once; typing in a text field does not', () => {
    idle({})
    render(<App />)
    fireEvent.keyDown(screen.getByRole('button', { name: 'Skip' }), { key: 'Enter' })
    fireEvent.keyDown(screen.getByRole('button', { name: 'Skip' }), { key: ' ' })
    expect(alerts.playClick).toHaveBeenCalledTimes(2)
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'New task' }), { key: ' ' })
    expect(alerts.playClick).toHaveBeenCalledTimes(2)
  })

  test('keyboard shortcuts pop too', () => {
    idle({})
    render(<App />)
    fireEvent.keyDown(document.body, { key: 's' })
    fireEvent.keyDown(document.body, { key: '2' })
    fireEvent.keyDown(document.body, { key: ' ' })
    expect(alerts.playClick).toHaveBeenCalledTimes(3)
  })

  test.each([{ clicks: false }, { sound: false }])('silent with %o', (settings) => {
    idle(settings)
    render(<App />)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Skip' }))
    fireEvent.keyDown(document.body, { key: 's' })
    expect(alerts.playClick).not.toHaveBeenCalled()
  })
})
