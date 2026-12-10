import { StrictMode } from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, vi } from 'vitest'
import { DEFAULT_SETTINGS } from './settings/settings'
import { createInitialState } from './timer/engine'
import userEvent from '@testing-library/user-event'
import { STORAGE_KEY } from './lib/storage'
import App from './App'

const setup = () => ({ user: userEvent.setup(), ...render(<App />) })
const modes = () => within(screen.getByRole('group', { name: 'Session type' }))

test('the active mode is exposed with aria-pressed and switching stops the timer', async () => {
  const { user } = setup()
  expect(modes().getByRole('button', { name: 'Focus' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(screen.getByRole('button', { name: 'Start' }))
  expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
  await user.click(modes().getByRole('button', { name: 'Long break' }))
  expect(modes().getByRole('button', { name: 'Long break' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  expect(screen.getByRole('timer')).toHaveAccessibleName('Long break, 15:00 left')
})

test('empty tasks cannot be added; tasks can be added, completed, edited, deleted and cleared', async () => {
  const { user } = setup()
  const add = screen.getByRole('button', { name: 'Add' })
  const input = screen.getByRole('textbox', { name: 'New task' })
  expect(add).toBeDisabled()
  await user.type(input, '   ')
  expect(add).toBeDisabled()
  await user.clear(input)
  await user.type(input, 'Write notes{Enter}')
  await user.type(input, 'Read paper{Enter}')
  expect(screen.getByText('2 tasks · 0 done')).toBeInTheDocument()

  // The first open task is NOW in the timer panel, with its own checkbox.
  const panel = within(screen.getByRole('timer').closest('.panel') as HTMLElement)
  expect(panel.getByText('Write notes')).toBeInTheDocument()
  await user.click(panel.getByRole('checkbox', { name: 'Done: Write notes' }))
  expect(screen.getByText('2 tasks · 1 done')).toBeInTheDocument()
  expect(panel.getByText('Read paper')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Read paper' }))
  const edit = screen.getByRole('textbox', { name: 'Edit task' })
  await user.clear(edit)
  await user.type(edit, 'Read two papers{Enter}')
  expect(screen.getByRole('button', { name: 'Read two papers' })).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Clear completed' }))
  expect(screen.getByText('1 task · 0 done')).toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'New task' })).toHaveFocus()
  // With nothing done, there is nothing to clear.
  expect(screen.queryByRole('button', { name: 'Clear completed' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Delete: Read two papers' }))
  // An empty list shows its empty state, not a count of nothing.
  expect(screen.queryByText(/tasks? · \d+ done/)).toBeNull()
  expect(screen.getByText('Nothing yet. The first open task becomes NOW.')).toBeInTheDocument()
})

test('settings save, clamp out-of-range values, and persist', async () => {
  const { user } = setup()
  await user.click(screen.getByRole('button', { name: 'Settings' }))
  const dialog = screen.getByRole('dialog', { name: 'Settings' })
  const focus = within(dialog).getByRole('spinbutton', { name: 'Focus' })
  await user.clear(focus)
  await user.type(focus, '50')
  const interval = within(dialog).getByRole('spinbutton', { name: /Long break after/ })
  await user.clear(interval)
  await user.type(interval, '99')
  // Bypass native constraint validation (jsdom would block submit) to test clamping.
  dialog.querySelector('form')!.noValidate = true
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  await act(async () => {})
  expect(screen.getByRole('timer')).toHaveAccessibleName('Focus, 50:00 left')
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
  expect(saved.settings).toMatchObject({ focusMin: 50, longBreakInterval: 8 })
})

test('Reset today works even with zero counts (it also stops a running session)', async () => {
  const { user } = setup()
  await user.click(screen.getByRole('button', { name: 'Start' }))
  await user.click(screen.getByRole('button', { name: 'Reset today' }))
  expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  expect(screen.getByRole('timer')).toHaveAccessibleName('Focus, 25:00 left')
})

test('tasks saved in another tab appear here; a cleared key leaves this tab alone', () => {
  setup()
  const tasks = [{ id: 'x', text: 'From the other tab', done: false, pomodoros: 0, estimate: null, lastCreditAt: null, notes: [], doneAt: null, cue: null }]
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 2, tasks }))
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: localStorage.getItem(STORAGE_KEY) }))
  })
  expect(screen.getByRole('button', { name: 'From the other tab' })).toBeInTheDocument()
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY, newValue: null }))
  })
  expect(screen.getByRole('button', { name: 'From the other tab' })).toBeInTheDocument()
})

describe('task credit (AC-1 to AC-3)', () => {
  const NOW = new Date(2026, 11, 10, 9).getTime()
  const t = (id: string, text: string) => ({ id, text, done: false, pomodoros: 0, estimate: null, lastCreditAt: null, notes: [], doneAt: null, cue: null })
  const seed = (endsAt: number) =>
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        v: 2,
        tasks: [t('a', 'First'), t('b', 'Second')],
        timer: { ...createInitialState(DEFAULT_SETTINGS, NOW), status: 'running', endsAt },
      }),
    )
  const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!).tasks.map((x: { pomodoros: number }) => x.pomodoros)

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  test('a finished focus session credits the NOW task; the break that follows does not', () => {
    seed(NOW + 1000)
    render(<App />)
    act(() => vi.advanceTimersByTime(1500))
    expect(saved()).toEqual([1, 0])
    act(() => vi.advanceTimersByTime(5 * 60_000 + 500)) // the auto-started short break ends
    expect(saved()).toEqual([1, 0])
  })

  test('a skipped focus session credits nothing', () => {
    seed(NOW + 60_000)
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }))
    act(() => vi.advanceTimersByTime(2000))
    expect(saved()).toEqual([0, 0])
  })

  test('a session that finished while the app was closed credits once', () => {
    seed(NOW - 1000)
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
    act(() => vi.advanceTimersByTime(1000))
    expect(saved()).toEqual([1, 0])
  })
})

test('estimates: set on add, shown on the NOW line (its row only names it), changeable and clearable (AC-4, AC-5)', async () => {
  const { user } = setup()
  await user.type(screen.getByRole('textbox', { name: 'New task' }), 'Write report')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Estimate for the new task' }), '3')
  await user.click(screen.getByRole('button', { name: 'Add' }))
  expect(screen.getAllByText('0 pomodoros, estimate 3')).toHaveLength(1) // on the NOW line; the NOW row doesn't repeat it
  expect(screen.getByRole('combobox', { name: 'Estimate for the new task' })).toHaveValue('')

  const row = screen.getByRole('combobox', { name: 'Estimate: Write report' })
  await user.selectOptions(row, '5')
  expect(screen.getAllByText('0 pomodoros, estimate 5')).toHaveLength(1)
  await user.selectOptions(row, '')
  expect(screen.queryByText(/estimate/)).not.toBeInTheDocument()
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).tasks[0]).toMatchObject({ estimate: null, pomodoros: 0 })
})

test('Alt+↓ on a task handle moves it, keeps focus, announces, and changes NOW (AC-7, AC-8)', async () => {
  const { user } = setup()
  const input = screen.getByRole('textbox', { name: 'New task' })
  await user.type(input, 'First{Enter}')
  await user.type(input, 'Second{Enter}')
  const panel = within(screen.getByRole('timer').closest('.panel') as HTMLElement)
  expect(panel.getByText('First')).toBeInTheDocument()

  const handle = screen.getByRole('button', { name: 'Move: First' })
  handle.focus()
  await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
  expect(panel.getByText('Second')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Move: First' })).toHaveFocus()
  expect(screen.getByRole('status')).toHaveTextContent('First: position 2 of 2')
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).tasks.map((t: { text: string }) => t.text)).toEqual(['Second', 'First'])
})

test('a single task has no reorder handle', async () => {
  const { user } = setup()
  await user.type(screen.getByRole('textbox', { name: 'New task' }), 'Only{Enter}')
  expect(screen.queryByRole('button', { name: 'Move: Only' })).not.toBeInTheDocument()
})

test('a theme picked in Settings previews at once, Cancel reverts it, Save keeps it (AC-9)', async () => {
  const { user } = setup()
  const theme = () => document.documentElement.dataset.theme
  await user.click(screen.getByRole('button', { name: 'Settings' }))
  await user.click(screen.getByRole('radio', { name: 'Retro Handheld' }))
  expect(theme()).toBe('retro-handheld')
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(theme()).toBe('system')

  await user.click(screen.getByRole('button', { name: 'Settings' }))
  await user.click(screen.getByRole('radio', { name: 'Light' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(theme()).toBe('light')
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).settings.theme).toBe('light')
})

test('sound settings save and persist: chime, volume and tick (AC-11, AC-12)', async () => {
  const { user } = setup()
  await user.click(screen.getByRole('button', { name: 'Settings' }))
  await user.selectOptions(screen.getByRole('combobox', { name: 'Chime' }), '8-bit')
  fireEvent.change(screen.getByRole('slider', { name: 'Volume' }), { target: { value: '40' } })
  expect(screen.getByText('40%')).toBeInTheDocument()
  await user.click(screen.getByRole('checkbox', { name: 'Tick each second during focus' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).settings).toMatchObject({ chime: 2, volume: 40, tick: true })
})

describe('focus view (AC-13, AC-14)', () => {
  test('F shows only the countdown, NOW and the controls; Escape returns focus to where it was', async () => {
    const { user } = setup()
    await user.type(screen.getByRole('textbox', { name: 'New task' }), 'Deep work{Enter}')
    const trigger = screen.getByRole('button', { name: 'Focus view' })
    trigger.focus()
    await user.keyboard('f')
    expect(document.querySelector('.app')).toHaveClass('app--focus')
    expect(screen.getByRole('heading', { name: 'Focus view' })).toHaveFocus()
    // Everything outside the timer is inert.
    for (const el of document.querySelectorAll('.topbar, .modes, .side, .today, .footer')) expect(el).toHaveAttribute('inert')
    expect(screen.getByRole('timer')).toBeInTheDocument()
    const panel = within(screen.getByRole('timer').closest('.panel') as HTMLElement)
    expect(panel.getByRole('checkbox', { name: 'Done: Deep work' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Skip' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Exit focus view' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(document.querySelector('.app')).not.toHaveClass('app--focus')
    expect(screen.getByRole('button', { name: 'Focus view' })).toHaveFocus()
  })

  test('Full screen requests the browser full screen; leaving it keeps the view open', async () => {
    const request = vi.fn(() => Promise.resolve())
    Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true })
    document.documentElement.requestFullscreen = request
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Focus view' }))
    await user.click(screen.getByRole('button', { name: 'Full screen' }))
    expect(request).toHaveBeenCalled()
    act(() => {
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    expect(document.querySelector('.app')).toHaveClass('app--focus')
    Object.defineProperty(document, 'fullscreenEnabled', { value: undefined, configurable: true })
  })
})

test('ticking off the last open task from the panel keeps keyboard focus on the timer', async () => {
  const { user } = setup()
  await user.type(screen.getByPlaceholderText('Add a task…'), 'Only task{Enter}')
  const panel = within(screen.getByRole('timer').closest('.panel') as HTMLElement)
  panel.getByRole('checkbox', { name: 'Done: Only task' }).focus()
  await user.keyboard(' ')
  expect(panel.queryByRole('checkbox')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus()
})

test('deleting a task, clearing completed and resetting today can each be undone', async () => {
  const { user } = setup()
  const input = screen.getByRole('textbox', { name: 'New task' })
  await user.type(input, 'Write notes{Enter}')
  await user.type(input, 'Read paper{Enter}')
  await user.type(input, 'Email Sam{Enter}')

  // Delete the middle task, add one meanwhile, then Undo: it returns to its place, the new one stays.
  await user.click(screen.getByRole('button', { name: 'Delete: Read paper' }))
  expect(screen.getByText('Task deleted.')).toBeInTheDocument()
  await user.type(input, 'Plan week{Enter}')
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  const texts = () => screen.getAllByRole('listitem').map((li) => li.querySelector('.task__text')?.textContent)
  expect(texts()).toEqual(['Write notes', 'Read paper', 'Email Sam', 'Plan week'])
  expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()

  // Clear completed, undone with Ctrl+Z.
  await user.click(screen.getByRole('checkbox', { name: 'Done: Email Sam' }))
  await user.click(screen.getByRole('button', { name: 'Clear completed' }))
  expect(screen.getByText('Cleared 1 completed.')).toBeInTheDocument()
  await user.click(document.body)
  await user.keyboard('{Control>}z{/Control}')
  expect(texts()).toContain('Email Sam')

  // Reset today, undone.
  await user.click(screen.getByRole('button', { name: 'Start' }))
  await user.click(screen.getByRole('button', { name: 'Reset today' }))
  expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
})

test('switching modes mid-session offers the session back; switching from an idle timer offers nothing', async () => {
  const { user } = setup()
  await user.click(modes().getByRole('button', { name: 'Short break' }))
  expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  await user.click(modes().getByRole('button', { name: 'Focus' }))

  await user.click(screen.getByRole('button', { name: 'Start' }))
  await user.click(document.body)
  await user.keyboard('2')
  expect(screen.getByText('Focus session discarded.')).toBeInTheDocument()
  expect(modes().getByRole('button', { name: 'Short break' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  expect(modes().getByRole('button', { name: 'Focus' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()

  // A paused session is offered back too, still paused; a second switch withdraws the first offer.
  await user.click(screen.getByRole('button', { name: 'Pause' }))
  await user.click(modes().getByRole('button', { name: 'Short break' }))
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  expect(screen.getByRole('button', { name: 'Resume' })).toBeInTheDocument()
  await user.click(modes().getByRole('button', { name: 'Short break' }))
  await user.click(modes().getByRole('button', { name: 'Long break' }))
  expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  await user.click(modes().getByRole('button', { name: 'Focus' }))
  await user.click(screen.getByRole('button', { name: 'Start' }))

  // Once the new mode's timer is used, the old session is no longer offered back.
  await user.click(modes().getByRole('button', { name: 'Long break' }))
  expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Start' }))
  expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
})

test('the Undo offer goes after 8 seconds unless held, and Reset today’s once the timer moves on', () => {
  vi.useFakeTimers()
  try {
    render(<App />)
    const start = () => fireEvent.click(screen.getByRole('button', { name: /^(Start|Resume)$/ }))
    const reset = () => fireEvent.click(screen.getByRole('button', { name: 'Reset today' }))
    const undo = () => screen.queryByRole('button', { name: 'Undo' })

    reset() // nothing to reset yet: no Undo offered
    expect(undo()).not.toBeInTheDocument()

    start()
    reset()
    expect(undo()).toBeInTheDocument()
    reset() // a second reset changes nothing and keeps the Undo that still restores the session
    expect(undo()).toBeInTheDocument()
    start()
    expect(undo()).not.toBeInTheDocument() // the timer moved on

    reset()
    act(() => vi.advanceTimersByTime(7900))
    expect(undo()).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(200))
    expect(undo()).not.toBeInTheDocument()

    start()
    reset()
    fireEvent.pointerEnter(undo()!.closest('.toast')!) // held while pointed at
    act(() => vi.advanceTimersByTime(20_000))
    expect(undo()).toBeInTheDocument()
    fireEvent.pointerLeave(undo()!.closest('.toast')!)
    act(() => vi.advanceTimersByTime(8100))
    expect(undo()).not.toBeInTheDocument()
  } finally {
    vi.useRealTimers()
  }
})

test('Ctrl+Z undoes from the empty New task field, but not while typing in a field with text', async () => {
  const { user } = setup()
  const input = screen.getByRole('textbox', { name: 'New task' })
  await user.type(input, 'Only task{Enter}')
  await user.click(screen.getByRole('button', { name: 'Delete: Only task' }))
  expect(input).toHaveFocus() // the last row went, so focus moved to the field
  await user.keyboard('{Control>}z{/Control}')
  expect(screen.getByRole('button', { name: 'Delete: Only task' })).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Delete: Only task' }))
  await user.type(input, 'draft')
  await user.keyboard('{Control>}z{/Control}')
  expect(screen.queryByRole('button', { name: 'Delete: Only task' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
})

test('the app name is the page heading', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1, name: 'Tomato' })).toBeInTheDocument()
})

describe('+5 min (AC-1 to AC-3)', () => {
  const NOW = new Date(2026, 11, 10, 9).getTime()
  const status = () => screen.getByRole('status')
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  test('shows only in a running or paused focus session, extends it and announces the new time', () => {
    render(<App />)
    expect(screen.queryByRole('button', { name: '+5 min' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    act(() => vi.advanceTimersByTime(60_000))
    fireEvent.click(screen.getByRole('button', { name: '+5 min' }))
    expect(screen.getByRole('timer')).toHaveAccessibleName('Focus, 29:00 left')
    expect(status()).toHaveTextContent('Added 5 minutes. 29:00 left.')
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    fireEvent.keyDown(document.body, { key: 'e' })
    expect(screen.getByRole('timer')).toHaveAccessibleName('Focus, 34:00 left')
    fireEvent.click(modes().getByRole('button', { name: 'Short break' }))
    expect(screen.queryByRole('button', { name: '+5 min' })).toBeNull()
  })

  test('reaching the cap from the keyboard moves focus to the timer, not to nowhere', () => {
    const timer = { ...createInitialState(DEFAULT_SETTINGS, NOW), status: 'paused', remainingMs: 60_000, totalMs: 113 * 60_000 }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 2, timer }))
    render(<App />)
    const plus = screen.getByRole('button', { name: '+5 min' })
    plus.focus()
    fireEvent.click(plus)
    expect(plus).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Resume' })).toHaveFocus()
  })

  test('is disabled at the 120-minute cap', () => {
    const timer = { ...createInitialState(DEFAULT_SETTINGS, NOW), status: 'paused', remainingMs: 60_000, totalMs: 118 * 60_000 }
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 2, timer }))
    render(<App />)
    expect(screen.getByRole('button', { name: '+5 min' })).toBeDisabled()
    fireEvent.keyDown(document.body, { key: 'e' })
    expect(screen.getByRole('timer')).toHaveAccessibleName('Focus, 01:00 left')
  })
})

describe('daily goal (AC-4, AC-5)', () => {
  const NOW = new Date(2026, 11, 10, 9).getTime()
  const MIN = 60_000
  const status = () => screen.getByRole('status')
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  const seed = (focusDone: number, goal: number) => {
    const base = createInitialState(DEFAULT_SETTINGS, NOW)
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        v: 2,
        settings: { ...DEFAULT_SETTINGS, focusMin: 1, shortMin: 1, dailyGoal: goal },
        timer: { ...base, status: 'running', endsAt: NOW + MIN, totalMs: MIN, remainingMs: MIN, counts: { ...base.counts, focus: focusDone } },
      }),
    )
  }
  /** Finishes the running focus session, then the break, and starts the next focus session. */
  const focusThenBreak = () => {
    act(() => vi.advanceTimersByTime(MIN + 500))
    act(() => vi.advanceTimersByTime(MIN + 500))
  }

  test('the session that reaches the goal says so, once a day', () => {
    seed(1, 2)
    render(<App />)
    expect(screen.getByText('Goal: 1 of 2 focus sessions')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(MIN + 500))
    expect(status()).toHaveTextContent('Focus session done. Time for a break. Daily goal reached.')
    expect(screen.getByText('Goal: 2 of 2 focus sessions · reached')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(MIN + 500)) // the break ends and the next focus session auto-starts
    act(() => vi.advanceTimersByTime(MIN + 500))
    expect(status()).toHaveTextContent('Focus session done. Time for a break.')
    expect(status()).not.toHaveTextContent('Daily goal reached')
  })

  test('reaching the goal again after Reset today is not announced a second time that day', async () => {
    seed(0, 1)
    render(<App />)
    act(() => vi.advanceTimersByTime(MIN + 500))
    expect(status()).toHaveTextContent('Daily goal reached.')
    fireEvent.click(screen.getByRole('button', { name: 'Reset today' }))
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    act(() => vi.advanceTimersByTime(MIN + 500))
    expect(status()).toHaveTextContent('Focus session done. Time for a break.')
    expect(status()).not.toHaveTextContent('Daily goal reached')
  })

  test('with no goal, nothing changes', () => {
    seed(0, 0)
    render(<App />)
    expect(screen.queryByText(/^Goal:/)).toBeNull()
    focusThenBreak()
    expect(status()).not.toHaveTextContent('Daily goal reached')
  })

  test('the goal is set in Settings and saved', async () => {
    vi.useRealTimers()
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    const dialog = screen.getByRole('dialog', { name: 'Settings' })
    const goal = within(dialog).getByRole('spinbutton', { name: /Daily focus goal/ })
    await user.clear(goal)
    await user.type(goal, '6')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await act(async () => {})
    expect(screen.getByText('Goal: 0 of 6 focus sessions')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).settings.dailyGoal).toBe(6)
  })
})

test('checking off a task with an estimate updates its row and Today (AC-6 to AC-8)', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.type(screen.getByRole('textbox', { name: 'New task' }), 'Problem set{Enter}')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Estimate: Problem set' }), '2')
  expect(screen.queryByText(/Within estimate/)).toBeNull()
  await user.click(screen.getAllByRole('checkbox', { name: 'Done: Problem set' })[0])
  expect(screen.getByText('took 0 · planned 2')).toBeInTheDocument()
  expect(screen.getByText('Within estimate: 1 of 1 finished today')).toBeInTheDocument()
  await user.click(screen.getByRole('checkbox', { name: 'Done: Problem set' }))
  expect(screen.queryByText(/Within estimate/)).toBeNull()
})

describe('recall card and notes (AC-9 to AC-12)', () => {
  const NOW = new Date(2026, 11, 10, 9).getTime()
  const MIN = 60_000
  const t = (id: string, text: string) => ({ id, text, done: false, pomodoros: 0, estimate: null, lastCreditAt: null, notes: [], doneAt: null, cue: null })
  const seed = ({ endsAt = NOW + MIN, tasks = [t('a', 'First'), t('b', 'Second')], recall = true } = {}) => {
    const base = createInitialState(DEFAULT_SETTINGS, NOW)
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        v: 2,
        settings: { ...DEFAULT_SETTINGS, focusMin: 1, shortMin: 1, recall },
        tasks,
        timer: { ...base, status: 'running', endsAt, totalMs: MIN, remainingMs: MIN },
      }),
    )
  }
  const card = () => screen.queryByRole('region', { name: 'What did you just learn?' })
  const box = () => screen.getByRole('textbox', { name: 'What did you just learn?' })
  const savedNotes = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!).tasks.map((x: { notes: unknown[] }) => x.notes)
  const finishFocus = () => act(() => vi.advanceTimersByTime(MIN + 500))

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  test('after a live focus session it asks, and Save keeps a dated note on the credited task', () => {
    seed()
    render(<App />)
    expect(card()).toBeNull()
    finishFocus()
    expect(card()).toBeInTheDocument()
    expect(box()).toHaveFocus()
    fireEvent.change(box(), { target: { value: 'Three points' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(card()).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Note saved')
    expect(savedNotes()[0]).toEqual([{ id: expect.any(String), at: NOW + MIN, text: 'Three points' }])
    expect(screen.getByRole('button', { name: 'Notes (1)' })).toBeInTheDocument()
  })

  test('the note goes to the task credited, even after NOW has changed', () => {
    seed()
    render(<App />)
    finishFocus()
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Done: First' })[0])
    fireEvent.change(box(), { target: { value: 'kept' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(savedNotes()[0]).toHaveLength(1)
    expect(savedNotes()[1]).toEqual([])
  })

  test('no card for a session caught up on load, a skipped session, no task, or with the setting off', () => {
    seed({ endsAt: NOW - 1000 })
    const first = render(<App />)
    expect(card()).toBeNull()
    first.unmount()

    seed()
    const second = render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }))
    act(() => vi.advanceTimersByTime(2000))
    expect(card()).toBeNull()
    second.unmount()

    seed({ tasks: [] })
    const third = render(<App />)
    finishFocus()
    expect(card()).toBeNull()
    third.unmount()

    seed({ recall: false })
    render(<App />)
    finishFocus()
    expect(card()).toBeNull()
  })

  test('the timer keeps going while it is open, and the next focus session replaces it with an empty one', () => {
    seed()
    render(<App />)
    finishFocus()
    fireEvent.change(box(), { target: { value: 'draft' } })
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument() // the break auto-started
    act(() => vi.advanceTimersByTime(MIN + 500)) // break ends, focus auto-starts
    expect(box()).toHaveValue('draft')
    finishFocus()
    expect(box()).toHaveValue('')
  })

  test('blank Save and Skip close it without saving', () => {
    seed()
    render(<App />)
    finishFocus()
    fireEvent.change(box(), { target: { value: '   ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(card()).toBeNull()
    act(() => vi.advanceTimersByTime(MIN + 500))
    finishFocus()
    fireEvent.click(screen.getByRole('button', { name: 'Skip note' }))
    expect(card()).toBeNull()
    expect(savedNotes()).toEqual([[], []])
  })

  test('if the credited task is deleted, the card says so and only closes', () => {
    seed()
    render(<App />)
    finishFocus()
    fireEvent.click(screen.getByRole('button', { name: 'Delete: First' }))
    expect(within(card()!).getByText('Task was deleted.')).toBeInTheDocument()
    fireEvent.click(within(card()!).getByRole('button', { name: 'Close' }))
    expect(card()).toBeNull()
  })

  test('in focus view, Escape closes the card first and leaves the view next', () => {
    seed()
    render(<App />)
    fireEvent.keyDown(document.body, { key: 'f' })
    expect(screen.getByRole('heading', { name: 'Focus view' })).toHaveFocus()
    finishFocus()
    expect(card()).toBeInTheDocument()
    // The focus view's heading is where focus rests there, so the card takes it.
    expect(box()).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: 'Skip note' })) // close via button, then reopen via the next session
    act(() => vi.advanceTimersByTime(MIN + 500))
    finishFocus()
    ;(screen.getByRole('button', { name: 'Save' }) as HTMLElement).focus()
    fireEvent.keyDown(screen.getByRole('button', { name: 'Save' }), { key: 'Escape' })
    expect(card()).toBeNull()
    expect(screen.getByRole('button', { name: 'Pause' })).toHaveFocus() // not dropped to <body>
    expect(document.querySelector('.app--focus')).not.toBeNull()
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(document.querySelector('.app--focus')).toBeNull()
  })

  test('it does not take focus from someone typing a task', () => {
    seed()
    render(<App />)
    const input = screen.getByRole('textbox', { name: 'New task' })
    input.focus()
    finishFocus()
    expect(card()).toBeInTheDocument()
    expect(input).toHaveFocus()
  })

  test('a deleted note can be undone', () => {
    seed({ tasks: [{ ...t('a', 'First'), notes: [{ id: 'n1', at: NOW - MIN, text: 'old note' }] }] as never })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Notes (1)' }))
    fireEvent.click(screen.getByRole('button', { name: /^Delete note/ }))
    expect(savedNotes()[0]).toEqual([])
    const undo = screen.getByRole('button', { name: 'Undo' })
    undo.focus()
    fireEvent.click(undo)
    expect(savedNotes()[0]).toEqual([{ id: 'n1', at: NOW - MIN, text: 'old note' }])
    expect(document.activeElement).not.toBe(document.body) // the Notes toggle was gone; focus still lands somewhere
  })

  test('the setting is in Settings and saved', async () => {
    vi.useRealTimers()
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    const dialog = screen.getByRole('dialog', { name: 'Settings' })
    const check = within(dialog).getByRole('checkbox', { name: 'Ask what I learned after each focus session' })
    expect(check).toBeChecked()
    await user.click(check)
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await act(async () => {})
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).settings.recall).toBe(false)
  })
})

describe('start cue (AC-13)', () => {
  test('a cue set on the NOW task shows under it on the NOW line, also in focus view', async () => {
    const { user } = setup()
    await user.type(screen.getByRole('textbox', { name: 'New task' }), 'Write essay intro{Enter}')
    const panel = within(screen.getByRole('timer').closest('.panel') as HTMLElement)
    expect(panel.queryByText(/^When:/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'When? Start cue for Write essay intro' }))
    await user.type(screen.getByRole('textbox', { name: "I'll start when… (Write essay intro)" }), 'after lunch, at the library desk{Enter}')
    expect(panel.getByText('When: after lunch, at the library desk')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Focus view' }))
    expect(panel.getByText('When: after lunch, at the library desk')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).tasks[0].cue).toBe('after lunch, at the library desk')
  })
})

describe('interval presets (AC-14, AC-15)', () => {
  const open = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Settings' }))
    const presets = within(dialog.getByRole('group', { name: 'Presets' }))
    const lengths = () => ['Focus', 'Short break', 'Long break'].map((n) => dialog.getByRole('spinbutton', { name: n }))
    return { dialog, presets, lengths }
  }

  test('the matching preset is pressed when Settings opens; Easy start fills 10/3/10 and Save makes the idle timer 10:00', async () => {
    const { user } = setup()
    const { dialog, presets, lengths } = await open(user)
    expect(presets.getByRole('button', { name: 'Classic' })).toHaveAttribute('aria-pressed', 'true')
    expect(presets.getByRole('button', { name: 'Easy start' })).toHaveAttribute('aria-pressed', 'false')
    expect(dialog.queryByText('Custom')).toBeNull()

    await user.click(presets.getByRole('button', { name: 'Easy start' }))
    expect(lengths().map((i) => (i as HTMLInputElement).value)).toEqual(['10', '3', '10'])
    expect(presets.getByRole('button', { name: 'Easy start' })).toHaveAttribute('aria-pressed', 'true')
    expect(presets.getByRole('button', { name: 'Classic' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('timer')).toHaveAccessibleName('Focus, 25:00 left') // nothing applies before Save

    await user.click(dialog.getByRole('button', { name: 'Save' }))
    await act(async () => {})
    expect(screen.getByRole('timer')).toHaveAccessibleName('Focus, 10:00 left')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).settings).toMatchObject({ focusMin: 10, shortMin: 3, longMin: 10 })
  })

  test('editing a length to match no preset shows Custom; Cancel keeps the saved lengths', async () => {
    const { user } = setup()
    let { dialog, presets, lengths } = await open(user)
    await user.click(presets.getByRole('button', { name: 'Deep work' }))
    await user.clear(lengths()[0])
    await user.type(lengths()[0], '12')
    expect(dialog.getByText('Custom')).toBeInTheDocument()
    for (const b of presets.getAllByRole('button')) expect(b).toHaveAttribute('aria-pressed', 'false')
    await user.click(dialog.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('timer')).toHaveAccessibleName('Focus, 25:00 left')

    ;({ dialog, presets, lengths } = await open(user))
    expect(lengths().map((i) => (i as HTMLInputElement).value)).toEqual(['25', '5', '15'])
    expect(presets.getByRole('button', { name: 'Classic' })).toHaveAttribute('aria-pressed', 'true')
  })
})
