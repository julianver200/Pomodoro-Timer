import { DEFAULT_SETTINGS, PRESETS, presetFor, sanitizeSettings } from './settings'

test('defaults are 25/5/15, long break every 4, auto-start and sound on', () => {
  expect(DEFAULT_SETTINGS).toEqual({
    focusMin: 25, shortMin: 5, longMin: 15, longBreakInterval: 4,
    autoStart: true, sound: true, notifications: false,
    theme: 'system', chime: 1, volume: 80, tick: false, clicks: true,
    dailyGoal: 0, recall: true,
  })
})

test('garbage falls back to defaults', () => {
  for (const bad of [null, undefined, 42, 'x', [], { focusMin: 'ten' }]) {
    expect(sanitizeSettings(bad)).toEqual(DEFAULT_SETTINGS)
  }
})

test('durations clamp to 1–120 and round; interval clamps to 2–8', () => {
  expect(sanitizeSettings({ focusMin: 0, shortMin: 999, longMin: 12.6, longBreakInterval: 1 })).toMatchObject({
    focusMin: 1, shortMin: 120, longMin: 13, longBreakInterval: 2,
  })
  expect(sanitizeSettings({ longBreakInterval: 50 }).longBreakInterval).toBe(8)
})

test('keeps valid booleans and ignores non-booleans', () => {
  expect(sanitizeSettings({ autoStart: false, sound: 'no', notifications: true })).toMatchObject({
    autoStart: false, sound: true, notifications: true,
  })
})

test('theme, chime, volume and tick are validated', () => {
  expect(sanitizeSettings({ theme: 'retro-handheld', chime: 3, volume: 40, tick: true })).toMatchObject({
    theme: 'retro-handheld', chime: 3, volume: 40, tick: true,
  })
  expect(sanitizeSettings({ theme: 'neon', chime: 7, volume: 250, tick: 'yes' })).toMatchObject({
    theme: 'system', chime: 1, volume: 100, tick: false,
  })
  expect(sanitizeSettings({ volume: -5 }).volume).toBe(0)
})

test('click sounds are a boolean, on by default', () => {
  expect(sanitizeSettings({ clicks: false }).clicks).toBe(false)
  expect(sanitizeSettings({ clicks: 'no' }).clicks).toBe(true)
})

test('daily goal clamps to 0–16 and is off by default', () => {
  expect(sanitizeSettings({ dailyGoal: 6 }).dailyGoal).toBe(6)
  expect(sanitizeSettings({ dailyGoal: 40 }).dailyGoal).toBe(16)
  expect(sanitizeSettings({ dailyGoal: -1 }).dailyGoal).toBe(0)
  expect(sanitizeSettings({ dailyGoal: 'x' }).dailyGoal).toBe(0)
})

test('the recall prompt is a boolean, on by default', () => {
  expect(sanitizeSettings({ recall: false }).recall).toBe(false)
  expect(sanitizeSettings({ recall: 1 }).recall).toBe(true)
})

test('presets: Classic, Easy start and Deep work, and presetFor names the one three lengths match', () => {
  expect(PRESETS.map((p) => [p.label, p.focusMin, p.shortMin, p.longMin])).toEqual([
    ['Classic', 25, 5, 15],
    ['Easy start', 10, 3, 10],
    ['Deep work', 50, 10, 20],
  ])
  expect(presetFor(25, 5, 15)).toBe('classic')
  expect(presetFor(10, 3, 10)).toBe('easy')
  expect(presetFor(50, 10, 20)).toBe('deep')
  expect(presetFor(12, 3, 10)).toBeNull()
  expect(presetFor(25, 5, 20)).toBeNull()
  expect(presetFor(DEFAULT_SETTINGS.focusMin, DEFAULT_SETTINGS.shortMin, DEFAULT_SETTINGS.longMin)).toBe('classic')
})
