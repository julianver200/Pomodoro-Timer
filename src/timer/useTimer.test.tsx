import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { DEFAULT_SETTINGS } from '../settings/settings'
import { createInitialState } from './engine'
import { useTimer } from './useTimer'

const MIN = 60_000
const T0 = new Date(2026, 11, 10, 9).getTime()

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(T0)
})
afterEach(() => vi.useRealTimers())

const setup = (settings = DEFAULT_SETTINGS, initial = createInitialState(settings, T0)) => {
  const onComplete = vi.fn()
  const hook = renderHook(({ s }) => useTimer(initial, s, onComplete), { initialProps: { s: settings } })
  return { ...hook, onComplete }
}

test('stays exact after 60 s with no ticks delivered (throttled tab)', () => {
  const { result } = setup()
  act(() => result.current.toggle())
  act(() => {
    vi.setSystemTime(T0 + 60_000) // the clock moves but no interval fires
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(result.current.remainingMs).toBe(24 * MIN)
})

test('fires onComplete exactly once, updates the title, and auto-starts the break', () => {
  const { result, onComplete } = setup()
  act(() => result.current.toggle())
  expect(document.title).toBe('25:00 · Focus')
  act(() => vi.advanceTimersByTime(25 * MIN + 500))
  expect(onComplete).toHaveBeenCalledTimes(1)
  // The second argument is the state after completion (the daily goal reads today's count from it).
  expect(onComplete).toHaveBeenCalledWith('focus', expect.objectContaining({ mode: 'shortBreak', counts: expect.objectContaining({ focus: 1 }) }))
  expect(result.current.state).toMatchObject({ mode: 'shortBreak', status: 'running' })
  expect(document.title).toMatch(/^0[45]:\d\d · Short break$/)
})

test('restoring a session that ended while closed counts it without alerts', () => {
  const running = { ...createInitialState(DEFAULT_SETTINGS, T0), status: 'running' as const, endsAt: T0 - 1000 }
  const { result, onComplete } = setup(DEFAULT_SETTINGS, running)
  expect(onComplete).not.toHaveBeenCalled()
  expect(result.current.state).toMatchObject({ mode: 'shortBreak', status: 'idle' })
  expect(result.current.state.counts.focus).toBe(1)
  expect(document.title).toBe('Tomato')
})

test('switching mode while running stops the timer (bug 3)', () => {
  const { result } = setup()
  act(() => result.current.toggle())
  act(() => result.current.switchMode('longBreak'))
  expect(result.current.state).toMatchObject({ mode: 'longBreak', status: 'idle' })
  expect(result.current.remainingMs).toBe(15 * MIN)
  expect(document.title).toBe('Tomato')
})

test('new durations apply right away when idle', () => {
  const { result, rerender } = setup()
  rerender({ s: { ...DEFAULT_SETTINGS, focusMin: 50 } })
  expect(result.current.remainingMs).toBe(50 * MIN)
})

test('onEnded fires for live completions and once for a session finished while closed', () => {
  const onEnded = vi.fn()
  const running = { ...createInitialState(DEFAULT_SETTINGS, T0), status: 'running' as const, endsAt: T0 - 1000 }
  const { result, rerender } = renderHook(({ s }) => useTimer(running, s, vi.fn(), onEnded), {
    initialProps: { s: DEFAULT_SETTINGS },
    reactStrictMode: true,
  })
  expect(onEnded).toHaveBeenCalledTimes(1)
  expect(onEnded).toHaveBeenCalledWith({ mode: 'focus', at: T0 - 1000 })
  rerender({ s: DEFAULT_SETTINGS })
  expect(onEnded).toHaveBeenCalledTimes(1)
  act(() => result.current.toggle()) // start the short break that followed
  act(() => vi.advanceTimersByTime(5 * MIN + 500))
  expect(onEnded).toHaveBeenCalledTimes(2)
  expect(onEnded).toHaveBeenLastCalledWith(expect.objectContaining({ mode: 'shortBreak' }))
})

test('onEnded runs before onComplete for a live completion (the recall card relies on it)', () => {
  const calls: string[] = []
  const { result } = renderHook(() =>
    useTimer(createInitialState(DEFAULT_SETTINGS, T0), DEFAULT_SETTINGS, () => calls.push('complete'), () => calls.push('ended')),
  )
  act(() => result.current.toggle())
  act(() => vi.advanceTimersByTime(25 * MIN + 500))
  expect(calls).toEqual(['ended', 'complete'])
})
