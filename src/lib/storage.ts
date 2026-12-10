import { DEFAULT_SETTINGS, isRecord, sanitizeSettings, type Settings } from '../settings/settings'
import { sanitizeTasks, type Task } from '../tasks/tasks'
import { MAX_SESSION_MS, MODES, createInitialState, durationMs, type Counts, type TimerState } from '../timer/engine'

export const STORAGE_KEY = 'pomosheesh:v2'
/** Written by v2.0. Read once to migrate, never written or removed (an old tab may still use it). */
export const LEGACY_KEY = 'pomosheesh:v1'

export interface SavedState {
  settings: Settings
  tasks: Task[]
  timer: TimerState
}

const isCount = (v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0

function sanitizeTimer(raw: unknown, settings: Settings, now: number): TimerState | null {
  if (!isRecord(raw) || !isRecord(raw.counts)) return null
  const { mode, status, endsAt, remainingMs, totalMs, cycle } = raw
  const c = raw.counts
  if (!MODES.includes(mode as TimerState['mode'])) return null
  if (status !== 'idle' && status !== 'running' && status !== 'paused') return null
  if (status === 'running' ? typeof endsAt !== 'number' : endsAt !== null) return null
  if (typeof remainingMs !== 'number' || remainingMs < 0 || remainingMs > MAX_SESSION_MS || !isCount(cycle)) return null
  if (typeof endsAt === 'number' && endsAt - now > MAX_SESSION_MS) return null
  if (typeof c.day !== 'string' || !isCount(c.focus) || !isCount(c.shortBreak) || !isCount(c.longBreak)) return null
  const counts: Counts = {
    day: c.day,
    focus: c.focus as number,
    shortBreak: c.shortBreak as number,
    longBreak: c.longBreak as number,
  }
  const left = typeof endsAt === 'number' ? Math.max(0, endsAt - now) : remainingMs
  const total =
    typeof totalMs === 'number' && totalMs >= left && totalMs <= MAX_SESSION_MS
      ? totalMs
      : Math.max(left, durationMs(mode as TimerState['mode'], settings))
  return { mode, status, endsAt, remainingMs, totalMs: total, cycle, counts } as TimerState
}

function read(key: string, version: number): Record<string, unknown> | null {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return isRecord(raw) && raw.v === version ? raw : null
  } catch {
    return null
  }
}

export function loadState(now: number): SavedState {
  const current = read(STORAGE_KEY, 2)
  // Migrate only on the first v2 load. Corrupt v2 data falls back to defaults, never to stale v2.0 data.
  const legacy = localStorage.getItem(STORAGE_KEY) === null ? read(LEGACY_KEY, 1) : null
  const data = current ?? legacy ?? {}
  const settings = sanitizeSettings({
    ...DEFAULT_SETTINGS,
    // v2.0 users keep the look they know; a first visit follows the system.
    ...(legacy ? { theme: 'cyber-tomato' } : {}),
    ...(isRecord(data.settings) ? data.settings : {}),
  })
  return {
    settings,
    tasks: sanitizeTasks(data.tasks),
    timer: sanitizeTimer(data.timer, settings, now) ?? createInitialState(settings, now),
  }
}

export function saveState(state: SavedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 2, ...state }))
  } catch {
    // Storage full or blocked (private mode): the app keeps working in memory.
  }
}
