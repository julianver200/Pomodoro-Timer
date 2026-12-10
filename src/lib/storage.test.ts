import { DEFAULT_SETTINGS } from '../settings/settings'
import { createInitialState } from '../timer/engine'
import { LEGACY_KEY, STORAGE_KEY, loadState, saveState } from './storage'

const NOW = new Date(2026, 11, 10, 9).getTime()

test('round-trips settings, tasks and timer state', () => {
  const timer = { ...createInitialState(DEFAULT_SETTINGS, NOW), status: 'running' as const, endsAt: NOW + 1000, cycle: 2 }
  const saved = { settings: { ...DEFAULT_SETTINGS, focusMin: 50 }, tasks: [{ id: 'a', text: 'x', done: false, pomodoros: 2, estimate: 3, lastCreditAt: 9, notes: [{ id: 'n', at: 5, text: 'learned' }], doneAt: null, cue: null }], timer }
  saveState(saved)
  expect(loadState(NOW)).toEqual(saved)
})

test('missing or corrupt storage falls back to defaults', () => {
  expect(loadState(NOW)).toEqual({ settings: DEFAULT_SETTINGS, tasks: [], timer: createInitialState(DEFAULT_SETTINGS, NOW) })
  localStorage.setItem(STORAGE_KEY, '{not json')
  expect(loadState(NOW).tasks).toEqual([])
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 2, timer: { mode: 'nap', status: 'running' } }))
  expect(loadState(NOW).timer).toEqual(createInitialState(DEFAULT_SETTINGS, NOW))
})

test('a running timer without endsAt is rejected', () => {
  const bad = { ...createInitialState(DEFAULT_SETTINGS, NOW), status: 'running', endsAt: null }
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 2, timer: bad }))
  expect(loadState(NOW).timer.status).toBe('idle')
})

test('restored durations longer than the 120-minute maximum are rejected', () => {
  const base = createInitialState(DEFAULT_SETTINGS, NOW)
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 2, timer: { ...base, status: 'paused', remainingMs: 1e10 } }))
  expect(loadState(NOW).timer).toEqual(base)
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 2, timer: { ...base, status: 'running', endsAt: NOW + 1e10 } }))
  expect(loadState(NOW).timer).toEqual(base)
})

test('a saved timer without totalMs gets one from its settings', () => {
  const { totalMs: _drop, ...old } = createInitialState(DEFAULT_SETTINGS, NOW)
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 2, timer: old }))
  expect(loadState(NOW).timer.totalMs).toBe(25 * 60_000)
})

test('v2.1 saves under the v2 key and never touches v1', () => {
  localStorage.setItem(LEGACY_KEY, 'untouched')
  saveState(loadState(NOW))
  expect(STORAGE_KEY).toBe('pomosheesh:v2')
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).v).toBe(2)
  expect(localStorage.getItem(LEGACY_KEY)).toBe('untouched')
})

test('v1 data migrates once: tasks gain pomodoro fields, theme stays Cyber Tomato', () => {
  const timer = { ...createInitialState(DEFAULT_SETTINGS, NOW), cycle: 2 }
  const { theme: _t, chime: _c, volume: _v, tick: _k, ...v1Settings } = { ...DEFAULT_SETTINGS, focusMin: 40 }
  localStorage.setItem(LEGACY_KEY, JSON.stringify({ v: 1, settings: v1Settings, tasks: [{ id: 'a', text: 'x', done: false }], timer }))
  const s = loadState(NOW)
  expect(s.settings).toMatchObject({ focusMin: 40, theme: 'cyber-tomato', chime: 1, volume: 80, tick: false })
  expect(s.tasks).toEqual([{ id: 'a', text: 'x', done: false, pomodoros: 0, estimate: null, lastCreditAt: null, notes: [], doneAt: null, cue: null }])
  expect(s.timer.cycle).toBe(2)
})

test('a first visit gets the System theme', () => {
  expect(loadState(NOW).settings.theme).toBe('system')
})

test('with both keys present, v2 wins even if an old tab wrote v1 later', () => {
  saveState({ ...loadState(NOW), tasks: [{ id: 'new', text: 'v2 task', done: false, pomodoros: 0, estimate: null, lastCreditAt: null, notes: [], doneAt: null, cue: null }] })
  localStorage.setItem(LEGACY_KEY, JSON.stringify({ v: 1, tasks: [{ id: 'old', text: 'v1 task', done: false }] }))
  expect(loadState(NOW).tasks.map((t) => t.id)).toEqual(['new'])
})

test('corrupt v2 data falls back to defaults and never brings back v1 data', () => {
  localStorage.setItem(STORAGE_KEY, '{not json')
  localStorage.setItem(LEGACY_KEY, JSON.stringify({ v: 1, tasks: [{ id: 'old', text: 'v1 task', done: false }] }))
  const state = loadState(NOW)
  expect(state.tasks).toEqual([])
  expect(state.settings.theme).toBe('system')
})

test('v2.1 data loads in v2.2 with no loss and defaults for the new fields', () => {
  const { dailyGoal: _g, recall: _r, ...v21Settings } = { ...DEFAULT_SETTINGS, focusMin: 30, theme: 'light' as const }
  const v21Task = { id: 'a', text: 'x', done: true, pomodoros: 3, estimate: 2, lastCreditAt: 7 }
  const timer = createInitialState(DEFAULT_SETTINGS, NOW)
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 2, settings: v21Settings, tasks: [v21Task], timer }))
  const s = loadState(NOW)
  expect(s.settings).toEqual({ ...DEFAULT_SETTINGS, focusMin: 30, theme: 'light', dailyGoal: 0, recall: true })
  expect(s.tasks).toEqual([{ ...v21Task, notes: [], doneAt: null, cue: null }])
})

test('an extended running session keeps its longer end time and length across a reload', () => {
  const base = createInitialState(DEFAULT_SETTINGS, NOW)
  const timer = { ...base, status: 'running' as const, endsAt: NOW + 33 * 60_000, totalMs: 35 * 60_000 }
  saveState({ settings: DEFAULT_SETTINGS, tasks: [], timer })
  expect(loadState(NOW).timer).toMatchObject({ endsAt: NOW + 33 * 60_000, totalMs: 35 * 60_000 })
})
