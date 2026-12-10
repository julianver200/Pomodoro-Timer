import { renderHook } from '@testing-library/react'
import { vi } from 'vitest'
import { useTick } from './useTick'

vi.mock('./alerts', () => ({ playTick: vi.fn() }))
const { playTick } = await import('./alerts')

const setup = (enabled: boolean, volume = 80) =>
  renderHook(({ ms, on, vol }) => useTick(on, ms, vol), { initialProps: { ms: 10_000, on: enabled, vol: volume } })

beforeEach(() => vi.mocked(playTick).mockClear())

test('ticks once each time the displayed second changes, never catching up', () => {
  const { rerender } = setup(true)
  rerender({ ms: 9_900, on: true, vol: 80 }) // same second (10)
  expect(playTick).not.toHaveBeenCalled()
  rerender({ ms: 8_999, on: true, vol: 80 }) // second 9
  rerender({ ms: 3_000, on: true, vol: 80 }) // jumped several seconds: one tick, not six
  expect(playTick).toHaveBeenCalledTimes(2)
  expect(playTick).toHaveBeenLastCalledWith(80)
})

test('silent when disabled (paused, a break, sound or tick off) or at volume 0', () => {
  const off = setup(false)
  off.rerender({ ms: 5_000, on: false, vol: 80 })
  const mute = setup(true, 0)
  mute.rerender({ ms: 5_000, on: true, vol: 0 })
  expect(playTick).not.toHaveBeenCalled()
})

test('silent while the tab is hidden', () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  const { rerender } = setup(true)
  rerender({ ms: 5_000, on: true, vol: 80 })
  expect(playTick).not.toHaveBeenCalled()
  visibility.mockRestore()
})
