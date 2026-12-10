import type { TimerSettings } from '../timer/engine'

export const THEMES = ['system', 'cyber-tomato', 'retro-handheld', 'cozy-night', 'light'] as const
export type ThemeId = (typeof THEMES)[number]

export const CHIME_IDS = [1, 2, 3] as const
export type ChimeId = (typeof CHIME_IDS)[number]

export interface Settings extends TimerSettings {
  sound: boolean
  notifications: boolean
  theme: ThemeId
  chime: ChimeId
  /** 0–100; 0 is silent. */
  volume: number
  /** Quiet tick each second during running focus sessions. */
  tick: boolean
  /** A soft pop when a button, checkbox or shortcut is pressed. */
  clicks: boolean
  /** Focus sessions to aim for today; 0 is off. */
  dailyGoal: number
  /** Ask what was learned after each focus session. */
  recall: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  focusMin: 25,
  shortMin: 5,
  longMin: 15,
  longBreakInterval: 4,
  autoStart: true,
  sound: true,
  notifications: false,
  theme: 'system',
  chime: 1,
  volume: 80,
  tick: false,
  clicks: true,
  dailyGoal: 0,
  recall: true,
}

/** One-click lengths for Settings. Common practice, not research-backed: the UI makes no claim about them. */
export const PRESETS = [
  { id: 'classic', label: 'Classic', focusMin: 25, shortMin: 5, longMin: 15 },
  { id: 'easy', label: 'Easy start', focusMin: 10, shortMin: 3, longMin: 10 },
  { id: 'deep', label: 'Deep work', focusMin: 50, shortMin: 10, longMin: 20 },
] as const
export type PresetId = (typeof PRESETS)[number]['id']

/** The preset these three lengths match, or null (Custom). */
export function presetFor(focusMin: number, shortMin: number, longMin: number): PresetId | null {
  return PRESETS.find((p) => p.focusMin === focusMin && p.shortMin === shortMin && p.longMin === longMin)?.id ?? null
}

export const LIMITS = { minutes: [1, 120], interval: [2, 8], volume: [0, 100], goal: [0, 16] } as const

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

function num(v: unknown, fallback: number, [min, max]: readonly [number, number]): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback
}

const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback)

/** Turns anything (stored JSON, form input) into valid settings. */
export function sanitizeSettings(raw: unknown): Settings {
  if (!isRecord(raw)) return DEFAULT_SETTINGS
  const d = DEFAULT_SETTINGS
  return {
    focusMin: num(raw.focusMin, d.focusMin, LIMITS.minutes),
    shortMin: num(raw.shortMin, d.shortMin, LIMITS.minutes),
    longMin: num(raw.longMin, d.longMin, LIMITS.minutes),
    longBreakInterval: num(raw.longBreakInterval, d.longBreakInterval, LIMITS.interval),
    autoStart: bool(raw.autoStart, d.autoStart),
    sound: bool(raw.sound, d.sound),
    notifications: bool(raw.notifications, d.notifications),
    theme: THEMES.includes(raw.theme as ThemeId) ? (raw.theme as ThemeId) : d.theme,
    chime: CHIME_IDS.includes(raw.chime as ChimeId) ? (raw.chime as ChimeId) : d.chime,
    volume: num(raw.volume, d.volume, LIMITS.volume),
    tick: bool(raw.tick, d.tick),
    clicks: bool(raw.clicks, d.clicks),
    dailyGoal: num(raw.dailyGoal, d.dailyGoal, LIMITS.goal),
    recall: bool(raw.recall, d.recall),
  }
}

export { isRecord }
