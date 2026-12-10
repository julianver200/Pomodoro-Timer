import { describe, expect, it } from 'vitest'
import { LIMITS } from '../settings/settings'
import {
  EXTEND_MS,
  MAX_SESSION_MS,
  type TimerSettings,
  type TimerState,
  canExtend,
  createInitialState,
  cycleCaption,
  dayKey,
  formatTime,
  nextMode,
  remaining,
  step,
} from './engine'

const MIN = 60_000
const settings: TimerSettings = {
  focusMin: 25,
  shortMin: 5,
  longMin: 15,
  longBreakInterval: 4,
  autoStart: true,
}
const T0 = new Date(2026, 11, 10, 9, 0, 0).getTime()

const run = (s: TimerState, now = T0, cfg = settings) =>
  step(s, { type: 'start', now }, cfg).state

/** Runs the current session to its end and returns the step result. */
const finish = (s: TimerState, cfg = settings) => {
  const started = s.status === 'running' ? s : run(s, s.endsAt ?? T0, cfg)
  return step(started, { type: 'tick', now: started.endsAt! }, cfg)
}

describe('defaults', () => {
  it('starts idle on a 25-minute focus session (bug 1: was 30)', () => {
    const s = createInitialState(settings, T0)
    expect(s).toMatchObject({ mode: 'focus', status: 'idle', remainingMs: 25 * MIN, cycle: 0 })
    expect(s.counts).toEqual({ day: dayKey(T0), focus: 0, shortBreak: 0, longBreak: 0 })
  })
})

describe('formatTime', () => {
  it('rounds up to whole seconds so a fresh session reads 25:00 and the end reads 00:00', () => {
    expect(formatTime(25 * MIN)).toBe('25:00')
    expect(formatTime(25 * MIN - 1)).toBe('25:00')
    expect(formatTime(61_000)).toBe('01:01')
    expect(formatTime(0)).toBe('00:00')
    expect(formatTime(-5)).toBe('00:00')
  })
})

describe('nextMode', () => {
  it('goes focus → short break until the cycle reaches the interval', () => {
    expect(nextMode('focus', 1, 4)).toBe('shortBreak')
    expect(nextMode('focus', 3, 4)).toBe('shortBreak')
    expect(nextMode('focus', 4, 4)).toBe('longBreak')
  })
  it('returns to focus after any break', () => {
    expect(nextMode('shortBreak', 2, 4)).toBe('focus')
    expect(nextMode('longBreak', 0, 4)).toBe('focus')
  })
})

describe('start / pause / remaining (bug 5: drift)', () => {
  it('computes the time left from endsAt, not from tick count', () => {
    const s = run(createInitialState(settings, T0))
    expect(s.status).toBe('running')
    expect(s.endsAt).toBe(T0 + 25 * MIN)
    // No ticks at all for 60 s (a throttled background tab): still exact.
    expect(remaining(s, T0 + 60_000)).toBe(24 * MIN)
  })

  it('pauses with the exact time left and resumes from it', () => {
    let s = run(createInitialState(settings, T0))
    s = step(s, { type: 'pause', now: T0 + 90_000 }, settings).state
    expect(s).toMatchObject({ status: 'paused', endsAt: null, remainingMs: 25 * MIN - 90_000 })
    expect(remaining(s, T0 + 10 * MIN)).toBe(25 * MIN - 90_000)
    s = run(s, T0 + 10 * MIN)
    expect(s.endsAt).toBe(T0 + 10 * MIN + 25 * MIN - 90_000)
  })

  it('ignores start while running and pause while not running', () => {
    const s = run(createInitialState(settings, T0))
    expect(step(s, { type: 'start', now: T0 + 5000 }, settings).state).toBe(s)
    const idle = createInitialState(settings, T0)
    expect(step(idle, { type: 'pause', now: T0 }, settings).state).toBe(idle)
  })

  it('a tick before the end changes nothing', () => {
    const s = run(createInitialState(settings, T0))
    const r = step(s, { type: 'tick', now: T0 + 1000 }, settings)
    expect(r.state).toBe(s)
    expect(r.completed).toBeNull()
  })
})

describe('completion', () => {
  it('counts the session, advances the cycle, and auto-starts the next one from now', () => {
    const r = finish(createInitialState(settings, T0))
    expect(r.completed).toBe('focus')
    expect(r.state).toMatchObject({ mode: 'shortBreak', status: 'running', cycle: 1 })
    expect(r.state.counts.focus).toBe(1)
    expect(r.state.endsAt).toBe(T0 + 25 * MIN + 5 * MIN)
  })

  it('stops idle on the next mode when auto-start is off', () => {
    const cfg = { ...settings, autoStart: false }
    const r = finish(createInitialState(cfg, T0), cfg)
    expect(r.state).toMatchObject({ mode: 'shortBreak', status: 'idle', endsAt: null, remainingMs: 5 * MIN })
  })

  it('gives a long break after the 4th focus session, then resets the cycle', () => {
    let s = createInitialState(settings, T0)
    const modes: string[] = []
    for (let i = 0; i < 9; i++) {
      const r = finish(s)
      modes.push(r.completed!)
      s = r.state
    }
    expect(modes).toEqual([
      'focus', 'shortBreak', 'focus', 'shortBreak', 'focus', 'shortBreak', 'focus', 'longBreak', 'focus',
    ])
    expect(s.counts).toMatchObject({ focus: 5, shortBreak: 3, longBreak: 1 })
    expect(s.cycle).toBe(1)
    expect(s.mode).toBe('shortBreak')
  })

  it('honours a custom interval (the old app used 3)', () => {
    const cfg = { ...settings, longBreakInterval: 3 }
    let s = createInitialState(cfg, T0)
    for (let i = 0; i < 5; i++) s = finish(s, cfg).state
    expect(s.mode).toBe('longBreak')
  })

  it('counts at most one session when the tab wakes long after endsAt', () => {
    const s = run(createInitialState(settings, T0))
    const wake = T0 + 3 * 60 * MIN // asleep for 3 hours
    const r = step(s, { type: 'tick', now: wake }, settings)
    expect(r.completed).toBe('focus')
    expect(r.state.counts).toMatchObject({ focus: 1, shortBreak: 0 })
    expect(r.state.endsAt).toBe(wake + 5 * MIN) // starts from now, not chained
    expect(step(r.state, { type: 'tick', now: wake + 1 }, settings).completed).toBeNull()
  })
})

describe('skip (bug 2)', () => {
  it('moves focus → short break without counting or advancing the cycle', () => {
    const s = run(createInitialState(settings, T0))
    const r = step(s, { type: 'skip', now: T0 + MIN }, settings)
    expect(r.completed).toBeNull()
    expect(r.state).toMatchObject({ mode: 'shortBreak', status: 'idle', cycle: 0, remainingMs: 5 * MIN })
    expect(r.state.counts).toMatchObject({ focus: 0, shortBreak: 0, longBreak: 0 })
  })

  it('moves a short break → focus without touching the counters', () => {
    const s = { ...createInitialState(settings, T0), mode: 'shortBreak' as const, cycle: 2 }
    const r = step(s, { type: 'skip', now: T0 }, settings).state
    expect(r).toMatchObject({ mode: 'focus', cycle: 2, remainingMs: 25 * MIN })
    expect(r.counts.shortBreak).toBe(0)
  })

  it('skipping a long break resets the cycle', () => {
    const s = { ...createInitialState(settings, T0), mode: 'longBreak' as const, cycle: 4 }
    expect(step(s, { type: 'skip', now: T0 }, settings).state).toMatchObject({ mode: 'focus', cycle: 0 })
  })

  it('never gives two long breaks in a row when focus is skipped right after one', () => {
    let s = createInitialState(settings, T0)
    for (let i = 0; i < 8; i++) s = finish(s).state // through the long break
    expect(s.mode).toBe('focus')
    expect(s.cycle).toBe(0)
    s = step(s, { type: 'skip', now: s.endsAt! }, settings).state
    expect(s.mode).toBe('shortBreak')
  })
})

describe('switchMode (bug 3: frozen timer)', () => {
  it('stops the timer and shows the full time of the new mode', () => {
    const s = run(createInitialState(settings, T0))
    const r = step(s, { type: 'switchMode', mode: 'longBreak' }, settings).state
    expect(r).toMatchObject({ mode: 'longBreak', status: 'idle', endsAt: null, remainingMs: 15 * MIN })
  })
  it('does not change the cycle or the counters', () => {
    const s = { ...createInitialState(settings, T0), cycle: 3 }
    const r = step(s, { type: 'switchMode', mode: 'shortBreak' }, settings).state
    expect(r.cycle).toBe(3)
    expect(r.counts).toEqual(s.counts)
  })
})

describe('reset', () => {
  it('clears today, the cycle, and returns to an idle focus session', () => {
    let s = createInitialState(settings, T0)
    for (let i = 0; i < 3; i++) s = finish(s).state
    const r = step(s, { type: 'reset', now: T0 + 2 * 60 * MIN }, settings).state
    expect(r).toMatchObject({ mode: 'focus', status: 'idle', cycle: 0, remainingMs: 25 * MIN, endsAt: null })
    expect(r.counts).toMatchObject({ focus: 0, shortBreak: 0, longBreak: 0 })
  })
})

describe('day rollover', () => {
  it('zeroes the counters at local midnight', () => {
    const cfg = { ...settings, autoStart: false }
    let s = createInitialState(cfg, T0)
    s = finish(s, cfg).state
    expect(s.counts.focus).toBe(1)
    const nextDay = new Date(2026, 11, 11, 0, 0, 1).getTime()
    const r = step(s, { type: 'tick', now: nextDay }, cfg)
    expect(r.state.counts).toEqual({ day: dayKey(nextDay), focus: 0, shortBreak: 0, longBreak: 0 })
  })

  it('counts a session that ends after midnight on the new day', () => {
    const late = new Date(2026, 11, 10, 23, 50).getTime()
    const s = run(createInitialState(settings, late), late)
    const r = step(s, { type: 'tick', now: s.endsAt! }, settings)
    expect(r.state.counts).toMatchObject({ day: dayKey(s.endsAt!), focus: 1 })
  })
})

describe('restore (page reload)', () => {
  it('keeps a running session running with the right time left', () => {
    const s = run(createInitialState(settings, T0))
    const r = step(s, { type: 'restore', now: T0 + 10 * MIN }, settings)
    expect(r.state.status).toBe('running')
    expect(remaining(r.state, T0 + 10 * MIN)).toBe(15 * MIN)
  })

  it('counts a session that ended while closed once, without auto-start or alerts', () => {
    const s = run(createInitialState(settings, T0))
    const r = step(s, { type: 'restore', now: T0 + 60 * MIN }, settings)
    expect(r.completed).toBeNull() // no chime or notification
    expect(r.state).toMatchObject({ mode: 'shortBreak', status: 'idle', remainingMs: 5 * MIN })
    expect(r.state.counts.focus).toBe(1)
  })
})

describe('settingsChanged', () => {
  it('applies new durations right away when idle', () => {
    const s = createInitialState(settings, T0)
    const cfg = { ...settings, focusMin: 50 }
    expect(step(s, { type: 'settingsChanged' }, cfg).state.remainingMs).toBe(50 * MIN)
  })

  it('leaves a running or paused session alone; the change applies from the next session', () => {
    const cfg = { ...settings, focusMin: 1, shortMin: 2 }
    const s = run(createInitialState(settings, T0))
    expect(step(s, { type: 'settingsChanged' }, cfg).state).toBe(s)
    const paused = step(s, { type: 'pause', now: T0 + MIN }, settings).state
    expect(step(paused, { type: 'settingsChanged' }, cfg).state).toBe(paused)
    const r = step(s, { type: 'tick', now: s.endsAt! }, cfg)
    expect(r.state.endsAt).toBe(s.endsAt! + 2 * MIN)
  })
})

describe('review fixes', () => {
  it('re-selecting the current mode keeps a running session', () => {
    const s = run(createInitialState(settings, T0))
    expect(step(s, { type: 'switchMode', mode: 'focus' }, settings).state).toBe(s)
  })
  it('keeps the session length fixed when durations change mid-session', () => {
    const s = run(createInitialState(settings, T0))
    expect(step(s, { type: 'settingsChanged' }, { ...settings, focusMin: 10 }).state.totalMs).toBe(25 * MIN)
  })
  it('updates the session length with the duration when idle', () => {
    const s = createInitialState(settings, T0)
    expect(step(s, { type: 'settingsChanged' }, { ...settings, focusMin: 50 }).state.totalMs).toBe(50 * MIN)
  })
})

describe('ended (task credit signal)', () => {
  it('reports the finished mode and its end time on a live completion', () => {
    const s = run(createInitialState(settings, T0))
    const r = step(s, { type: 'tick', now: s.endsAt! + 5 }, settings)
    expect(r.ended).toEqual({ mode: 'focus', at: s.endsAt })
  })
  it('reports a completion found on restore, without alerts', () => {
    const s = run(createInitialState(settings, T0))
    const r = step(s, { type: 'restore', now: s.endsAt! + 10 * MIN }, settings)
    expect(r.completed).toBeNull()
    expect(r.ended).toEqual({ mode: 'focus', at: s.endsAt })
  })
  it('is null for skips, ticks mid-session and restores of a live session', () => {
    const s = run(createInitialState(settings, T0))
    expect(step(s, { type: 'skip', now: T0 + MIN }, settings).ended).toBeNull()
    expect(step(s, { type: 'tick', now: T0 + MIN }, settings).ended).toBeNull()
    expect(step(s, { type: 'restore', now: T0 + MIN }, settings).ended).toBeNull()
  })
})

test('reset of an already-reset day, and settings that leave the lengths alone, keep the same state object', () => {
  const now = new Date(2026, 11, 10, 9).getTime()
  const fresh = createInitialState(settings, now)
  expect(step(fresh, { type: 'reset', now }, settings).state).toBe(fresh)
  expect(step(fresh, { type: 'settingsChanged' }, { ...settings }).state).toBe(fresh)
  expect(step(fresh, { type: 'settingsChanged' }, { ...settings, focusMin: 30 }).state).not.toBe(fresh)
})

test('undo of Reset today after midnight brings back the clock but not yesterday’s counts', () => {
  const before = { ...createInitialState(settings, new Date(2026, 11, 10, 23, 59).getTime()), cycle: 2 }
  before.counts = { ...before.counts, focus: 3 }
  const after = step(before, { type: 'undo', state: before, now: new Date(2026, 11, 11, 0, 0, 5).getTime() }, settings).state
  expect(after.counts.focus).toBe(0)
  expect(after.counts.day).not.toBe(before.counts.day)
})

describe('extend (+5 min, AC-1 to AC-3)', () => {
  const extend = (s: TimerState, now = T0) => step(s, { type: 'extend', now }, settings)

  it('shares its 120-minute cap with the longest allowed setting', () => {
    expect(EXTEND_MS).toBe(5 * MIN)
    expect(MAX_SESSION_MS).toBe(LIMITS.minutes[1] * MIN)
  })

  it('adds 5 minutes to a running focus session and to its full length', () => {
    const s = run(createInitialState(settings, T0))
    const { state, completed, ended } = extend(s, T0 + 24 * MIN)
    expect(state).toMatchObject({ status: 'running', endsAt: T0 + 30 * MIN, totalMs: 30 * MIN })
    expect(remaining(state, T0 + 24 * MIN)).toBe(6 * MIN)
    expect(completed).toBeNull()
    expect(ended).toBeNull()
  })

  it('adds 5 minutes to a paused focus session and keeps it paused', () => {
    const paused = step(run(createInitialState(settings, T0)), { type: 'pause', now: T0 + 20 * MIN }, settings).state
    expect(extend(paused).state).toMatchObject({ status: 'paused', remainingMs: 10 * MIN, totalMs: 30 * MIN })
  })

  it('does nothing while idle, in breaks, past the cap, or once the session has run out', () => {
    const idle = createInitialState(settings, T0)
    expect(extend(idle).state).toBe(idle)
    const shortBreak = run(step(idle, { type: 'switchMode', mode: 'shortBreak' }, settings).state)
    expect(extend(shortBreak).state).toBe(shortBreak)
    const nearCap = { ...run(idle), totalMs: MAX_SESSION_MS - 4 * MIN }
    expect(canExtend(nearCap, T0)).toBe(false)
    expect(extend(nearCap).state).toBe(nearCap)
    const atCap = { ...run(idle), totalMs: MAX_SESSION_MS - 5 * MIN }
    expect(canExtend(atCap, T0)).toBe(true)
    const over = run(idle)
    expect(canExtend(over, over.endsAt!)).toBe(false)
    expect(extend(over, over.endsAt!).state).toBe(over)
  })

  it('an extended session ends once, at its new end time', () => {
    const s = extend(run(createInitialState(settings, T0)), T0 + MIN).state
    const early = step(s, { type: 'tick', now: T0 + 25 * MIN }, settings)
    expect(early.completed).toBeNull()
    const done = step(early.state, { type: 'tick', now: T0 + 30 * MIN }, settings)
    expect(done.completed).toBe('focus')
    expect(done.ended).toEqual({ mode: 'focus', at: T0 + 30 * MIN })
    expect(done.state.counts.focus).toBe(1)
    expect(step(done.state, { type: 'tick', now: T0 + 30 * MIN + 1 }, settings).completed).toBeNull()
  })
})

describe('cycleCaption', () => {
  it('counts focus sessions toward the long break, capped at the interval', () => {
    expect(cycleCaption('focus', 0, 4)).toBe('Focus 1 of 4 before the long break')
    expect(cycleCaption('focus', 3, 4)).toBe('Focus 4 of 4 before the long break')
    expect(cycleCaption('focus', 6, 4)).toBe('Focus 4 of 4 before the long break')
  })
  it('speaks to the break', () => {
    expect(cycleCaption('shortBreak', 1, 4)).toBe('Short break. Stand up, look away.')
    expect(cycleCaption('longBreak', 0, 4)).toBe('Long break. You earned it.')
  })
})
