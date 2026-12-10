import { afterAll, afterEach, beforeAll, beforeEach, describe, vi } from 'vitest'
import { CHIMES, notify, playChime, playClick, playTick, primeAudio } from './alerts'

class FakeParam {
  value = 0
  setValueAtTime = vi.fn()
  exponentialRampToValueAtTime = vi.fn()
}
class FakeNode {
  connect = vi.fn((next: unknown) => next)
}
class FakeOsc extends FakeNode {
  type = 'sine'
  frequency = new FakeParam()
  start = vi.fn()
  stop = vi.fn()
}
class FakeGain extends FakeNode {
  gain = new FakeParam()
}
class FakeCtx {
  static last: FakeCtx
  state = 'running'
  currentTime = 0
  destination = {}
  oscs: FakeOsc[] = []
  gains: FakeGain[] = []
  constructor() {
    FakeCtx.last = this
  }
  resume = vi.fn()
  createOscillator = () => {
    const o = new FakeOsc()
    this.oscs.push(o)
    return o
  }
  createGain = () => {
    const g = new FakeGain()
    this.gains.push(g)
    return g
  }
}

const original = globalThis.AudioContext
beforeAll(() => {
  globalThis.AudioContext = FakeCtx as unknown as typeof AudioContext
  primeAudio()
})
afterAll(() => {
  globalThis.AudioContext = original
})
beforeEach(() => {
  FakeCtx.last.oscs = []
  FakeCtx.last.gains = []
})

const peaks = () => FakeCtx.last.gains.map((g) => g.gain.exponentialRampToValueAtTime.mock.calls[0][0] as number)

test.each([1, 2, 3] as const)('chime %i plays its own notes', (id) => {
  playChime(id, 100)
  expect(FakeCtx.last.oscs.map((o) => o.frequency.value)).toEqual(CHIMES[id].notes.map(([freq]) => freq))
})

test('volume scales the chime; 0 is silent', () => {
  playChime(1, 100)
  const loud = peaks()[0]
  FakeCtx.last.gains = []
  playChime(1, 40)
  expect(peaks()[0]).toBeLessThan(loud)
  FakeCtx.last.oscs = []
  playChime(1, 0)
  playTick(0)
  expect(FakeCtx.last.oscs).toHaveLength(0)
})

test('the tick is one short, quiet blip', () => {
  playChime(1, 80)
  const chimePeak = peaks()[0]
  FakeCtx.last.gains = []
  FakeCtx.last.oscs = []
  playTick(80)
  expect(FakeCtx.last.oscs).toHaveLength(1)
  expect(peaks()[0]).toBeLessThan(chimePeak / 4)
})

test('the click is one short triangle pop that sweeps down, scaled by volume', () => {
  playClick(100)
  expect(FakeCtx.last.oscs).toHaveLength(1)
  const [osc] = FakeCtx.last.oscs
  expect(osc.type).toBe('triangle')
  const [[from], [to]] = [osc.frequency.setValueAtTime.mock.calls[0], osc.frequency.exponentialRampToValueAtTime.mock.calls[0]]
  expect(to).toBeLessThan(from)
  const loud = peaks()[0]
  FakeCtx.last.gains = []
  playClick(40)
  expect(peaks()[0]).toBeLessThan(loud)
  FakeCtx.last.oscs = []
  playClick(0)
  expect(FakeCtx.last.oscs).toHaveLength(0)
})

describe('notify (AC-18)', () => {
  const NotificationMock = vi.fn()
  beforeEach(() => {
    NotificationMock.mockClear()
    vi.stubGlobal('Notification', Object.assign(NotificationMock, { permission: 'granted' }))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'serviceWorker')
  })

  const flush = () => new Promise((r) => setTimeout(r, 0))

  test('goes through an active service worker, even before it controls the page (first visit)', async () => {
    const showNotification = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { controller: null, getRegistration: () => Promise.resolve({ active: {}, showNotification }) },
    })
    notify('Focus complete', 'Time for a break.')
    await flush()
    expect(showNotification).toHaveBeenCalledWith('Focus complete', { body: 'Time for a break.', tag: 'tomato' })
    expect(NotificationMock).not.toHaveBeenCalled()
  })

  test('falls back to the page Notification when no worker is active yet', async () => {
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { controller: null, getRegistration: () => Promise.resolve(undefined) },
    })
    notify('Focus complete', 'Time for a break.')
    await flush()
    expect(NotificationMock).toHaveBeenCalledWith('Focus complete', { body: 'Time for a break.', tag: 'tomato' })
  })

  test('falls back to the page Notification without a service worker', () => {
    notify('Focus complete', 'Time for a break.')
    expect(NotificationMock).toHaveBeenCalledWith('Focus complete', { body: 'Time for a break.', tag: 'tomato' })
  })

  test('does nothing without permission', () => {
    vi.stubGlobal('Notification', Object.assign(NotificationMock, { permission: 'denied' }))
    notify('x', 'y')
    expect(NotificationMock).not.toHaveBeenCalled()
  })
})
