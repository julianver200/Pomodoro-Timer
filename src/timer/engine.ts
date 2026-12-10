/**
 * Pure Pomodoro timer engine. No timers, no DOM, no clock reads: every
 * function takes `now` explicitly so the rules are deterministic and testable.
 */

export type Mode = 'focus' | 'shortBreak' | 'longBreak'
export type Status = 'idle' | 'running' | 'paused'

export interface TimerSettings {
  focusMin: number
  shortMin: number
  longMin: number
  longBreakInterval: number
  autoStart: boolean
}

export interface Counts {
  /** Local calendar day (YYYY-MM-DD) the counts belong to. */
  day: string
  focus: number
  shortBreak: number
  longBreak: number
}

export interface TimerState {
  mode: Mode
  status: Status
  /** Epoch ms when a running session ends; null unless running. */
  endsAt: number | null
  /** Time left while idle or paused. Ignored while running (endsAt rules). */
  remainingMs: number
  /** Full length of the session on the clock, fixed when it was entered (drives the progress fill). */
  totalMs: number
  /** Focus sessions completed since the last long break. */
  cycle: number
  counts: Counts
}

export type TimerAction =
  | { type: 'start'; now: number }
  | { type: 'pause'; now: number }
  | { type: 'tick'; now: number }
  | { type: 'skip'; now: number }
  | { type: 'switchMode'; mode: Mode }
  | { type: 'reset'; now: number }
  | { type: 'restore'; now: number }
  | { type: 'settingsChanged' }
  /** +5 min: a focus session that is running or paused gets longer. */
  | { type: 'extend'; now: number }
  /** Undo of Reset today: puts back the state from before it. A session that ended meanwhile ends on the next tick. */
  | { type: 'undo'; state: TimerState; now: number }

export interface StepResult {
  state: TimerState
  /** The mode that just finished on a live tick; drives chime/notification. */
  completed: Mode | null
  /** Any finished session, live, caught up or found on restore, with its end time. Drives task credit. */
  ended: { mode: Mode; at: number } | null
}

/** How much +5 min adds. */
export const EXTEND_MS = 5 * 60_000
/** No session is ever longer than this (the longest length Settings allows). */
export const MAX_SESSION_MS = 120 * 60_000

export const MODES: readonly Mode[] = ['focus', 'shortBreak', 'longBreak']

export const MODE_LABEL: Record<Mode, string> = {
  focus: 'Focus',
  shortBreak: 'Short break',
  longBreak: 'Long break',
}

export function durationMs(mode: Mode, s: TimerSettings): number {
  const min = mode === 'focus' ? s.focusMin : mode === 'shortBreak' ? s.shortMin : s.longMin
  return min * 60_000
}

export function dayKey(now: number): string {
  const d = new Date(now)
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

export function formatTime(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = String(Math.floor(total / 60)).padStart(2, '0')
  const s = String(total % 60).padStart(2, '0')
  return `${m}:${s}`
}

export function nextMode(finished: Mode, cycle: number, interval: number): Mode {
  if (finished !== 'focus') return 'focus'
  return cycle >= interval ? 'longBreak' : 'shortBreak'
}

export function remaining(state: TimerState, now: number): number {
  return state.status === 'running' && state.endsAt !== null
    ? Math.max(0, state.endsAt - now)
    : state.remainingMs
}

/** Whether +5 min would apply now: a focus session that hasn't run out, with room under the cap. */
export function canExtend(state: TimerState, now: number): boolean {
  if (state.mode !== 'focus' || state.totalMs + EXTEND_MS > MAX_SESSION_MS) return false
  if (state.status === 'paused') return true
  return state.status === 'running' && state.endsAt !== null && now < state.endsAt
}

const emptyCounts = (now: number): Counts => ({ day: dayKey(now), focus: 0, shortBreak: 0, longBreak: 0 })

export function createInitialState(s: TimerSettings, now: number): TimerState {
  return {
    mode: 'focus',
    status: 'idle',
    endsAt: null,
    remainingMs: durationMs('focus', s),
    totalMs: durationMs('focus', s),
    cycle: 0,
    counts: emptyCounts(now),
  }
}

/** Zeroes the counters when the local day has changed. */
function rollDay(state: TimerState, now: number): TimerState {
  return state.counts.day === dayKey(now) ? state : { ...state, counts: emptyCounts(now) }
}

/** Puts `mode` on the clock, idle or running from `now`. */
function enter(state: TimerState, mode: Mode, s: TimerSettings, run: boolean, now: number): TimerState {
  const ms = durationMs(mode, s)
  return run
    ? { ...state, mode, status: 'running', endsAt: now + ms, remainingMs: ms, totalMs: ms }
    : { ...state, mode, status: 'idle', endsAt: null, remainingMs: ms, totalMs: ms }
}

function complete(state: TimerState, s: TimerSettings, now: number, autoStart: boolean): TimerState {
  const finished = state.mode
  const rolled = rollDay(state, now)
  const cycle = finished === 'focus' ? rolled.cycle + 1 : finished === 'longBreak' ? 0 : rolled.cycle
  const counts = { ...rolled.counts, [finished]: rolled.counts[finished] + 1 }
  const next = nextMode(finished, cycle, s.longBreakInterval)
  return enter({ ...rolled, cycle, counts }, next, s, autoStart, now)
}

const unchanged = (state: TimerState): StepResult => ({ state, completed: null, ended: null })

/** `next`, or `state` itself when nothing actually changed, so callers can tell a no-op by identity. */
const keepIfSame = (state: TimerState, next: TimerState): TimerState =>
  JSON.stringify(next) === JSON.stringify(state) ? state : next

export function step(state: TimerState, action: TimerAction, s: TimerSettings): StepResult {
  switch (action.type) {
    case 'start': {
      if (state.status === 'running') return unchanged(state)
      const rolled = rollDay(state, action.now)
      return unchanged({ ...rolled, status: 'running', endsAt: action.now + rolled.remainingMs })
    }
    case 'pause': {
      if (state.status !== 'running') return unchanged(state)
      return unchanged({ ...state, status: 'paused', endsAt: null, remainingMs: remaining(state, action.now) })
    }
    case 'tick': {
      if (state.status === 'running' && state.endsAt !== null && action.now >= state.endsAt) {
        return {
          state: complete(state, s, action.now, s.autoStart),
          completed: state.mode,
          ended: { mode: state.mode, at: state.endsAt },
        }
      }
      return unchanged(rollDay(state, action.now))
    }
    case 'restore': {
      if (state.status === 'running' && state.endsAt !== null && action.now >= state.endsAt) {
        return { state: complete(state, s, action.now, false), completed: null, ended: { mode: state.mode, at: state.endsAt } }
      }
      return unchanged(rollDay(state, action.now))
    }
    case 'skip': {
      const rolled = rollDay(state, action.now)
      const cycle = state.mode === 'longBreak' ? 0 : rolled.cycle
      const next: Mode = state.mode === 'focus' ? 'shortBreak' : 'focus'
      return unchanged(enter({ ...rolled, cycle }, next, s, false, action.now))
    }
    case 'switchMode':
      // Re-selecting the current mode keeps the session; only a different mode restarts the clock.
      return action.mode === state.mode ? unchanged(state) : unchanged(enter(state, action.mode, s, false, 0))
    case 'reset':
      return unchanged(keepIfSame(state, enter({ ...state, cycle: 0, counts: emptyCounts(action.now) }, 'focus', s, false, action.now)))
    case 'undo':
      return unchanged(rollDay(action.state, action.now))
    case 'extend': {
      // A session that has already run out is left for the next tick to complete.
      if (!canExtend(state, action.now)) return unchanged(state)
      const totalMs = state.totalMs + EXTEND_MS
      return unchanged(
        state.status === 'running'
          ? { ...state, totalMs, endsAt: state.endsAt! + EXTEND_MS }
          : { ...state, totalMs, remainingMs: state.remainingMs + EXTEND_MS },
      )
    }
    case 'settingsChanged':
      // Only lengths matter to the clock; other settings (theme, sound) leave the state object as it is.
      return state.status === 'idle' ? unchanged(keepIfSame(state, enter(state, state.mode, s, false, 0))) : unchanged(state)
  }
}

/** Where the visitor is in the cycle; the Today strip prints it beside the day's squares. */
export function cycleCaption(mode: Mode, cycle: number, interval: number): string {
  if (mode === 'focus') return `Focus ${Math.min(cycle + 1, interval)} of ${interval} before the long break`
  return mode === 'shortBreak' ? 'Short break. Stand up, look away.' : 'Long break. You earned it.'
}
