import { fireEvent, render, screen, within } from '@testing-library/react'
import { useReducer } from 'react'
import { vi } from 'vitest'
import { tasksReducer, type Task } from '../tasks/tasks'
import { TaskList, VISIBLE_TASKS } from './TaskList'

const task = (n: number): Task => ({
  id: `t${n}`,
  text: `Task ${n}`,
  done: false,
  pomodoros: 0,
  estimate: null,
  lastCreditAt: null,
  notes: [],
  doneAt: null,
  cue: null,
})
const list = (count: number) => Array.from({ length: count }, (_, i) => task(i + 1))

function Harness({ initial, nowId }: { initial: Task[]; nowId?: string }) {
  const [tasks, dispatch] = useReducer(tasksReducer, initial)
  return <TaskList tasks={tasks} nowId={nowId} dispatch={dispatch} announce={() => {}} />
}

/** Rows 88.5px tall (wrapped text gives fractional heights), stacked from the list's top at 200px. */
const ROW = 88.5
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const i = this.tagName === 'LI' ? [...this.parentElement!.children].indexOf(this) : -1
    const top = i < 0 ? 200 : 200 + i * ROW
    return { top, bottom: i < 0 ? top : top + ROW, left: 0, right: 300, width: 300, height: i < 0 ? 0 : ROW } as DOMRect
  })
})
afterEach(() => vi.restoreAllMocks())

test(`up to ${VISIBLE_TASKS} tasks show in full; past that the list stops at the ${VISIBLE_TASKS}th row and scrolls`, () => {
  const { rerender } = render(<Harness key="4" initial={list(VISIBLE_TASKS)} />)
  let ul = screen.getByRole('list')
  expect(ul).not.toHaveAttribute('data-scroll')
  expect(ul.style.maxHeight).toBe('')

  rerender(<Harness key="5" initial={list(VISIBLE_TASKS + 1)} />)
  ul = screen.getByRole('list')
  expect(ul).toHaveAttribute('data-scroll')
  expect(ul.style.maxHeight).toBe(`${Math.ceil(VISIBLE_TASKS * ROW)}px`) // 354px, rounded up, never short of row 4's rule
})

test('a task added to a scrolling list is scrolled into view', () => {
  render(<Harness initial={list(VISIBLE_TASKS + 1)} />)
  const ul = screen.getByRole('list')
  let scrollTop = 0
  Object.defineProperties(ul, {
    scrollHeight: { value: 600, configurable: true },
    scrollTop: { get: () => scrollTop, set: (v: number) => {
      scrollTop = v
    }, configurable: true },
  })
  fireEvent.change(screen.getByRole('textbox', { name: 'New task' }), { target: { value: 'Ship it' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add' }))
  expect(screen.getAllByRole('listitem')).toHaveLength(VISIBLE_TASKS + 2)
  expect(scrollTop).toBe(600)
})

test('a finished task with an estimate says how it went; others say nothing (AC-7)', () => {
  render(
    <Harness
      initial={[
        { ...task(1), done: true, doneAt: 1, pomodoros: 3, estimate: 2 },
        { ...task(2), done: true, doneAt: 1, pomodoros: 2, estimate: null },
        { ...task(3), pomodoros: 1, estimate: 2 },
      ]}
    />,
  )
  const [one, two, three] = screen.getAllByRole('listitem')
  expect(within(one).getByText('took 3 · planned 2')).toBeInTheDocument()
  expect(within(two).queryByText(/planned/)).toBeNull()
  expect(within(three).queryByText(/planned/)).toBeNull()
})

test('notes: a toggle shows them newest first, as plain text (AC-12)', () => {
  const notes = [
    { id: 'n1', at: new Date(2026, 11, 10, 9, 5).getTime(), text: 'first' },
    { id: 'n2', at: new Date(2026, 11, 10, 9, 40).getTime(), text: '<b>second</b>' },
  ]
  render(<Harness initial={[{ ...task(1), notes }, task(2)]} />)
  const [one, two] = screen.getAllByRole('listitem')
  expect(within(two).queryByRole('button', { name: /Notes/ })).toBeNull()
  const toggle = within(one).getByRole('button', { name: 'Notes (2)' })
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  fireEvent.click(toggle)
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  const shown = within(document.getElementById(toggle.getAttribute('aria-controls')!)!).getAllByRole('listitem')
  expect(shown.map((li) => li.querySelector('.note__text')!.textContent)).toEqual(['<b>second</b>', 'first'])
  expect(document.querySelector('.note__text b')).toBeNull()
  fireEvent.click(within(shown[0]).getByRole('button', { name: /^Delete note/ }))
  expect(within(one).getByRole('button', { name: 'Notes (1)' })).toBeInTheDocument()
})

describe('start cue (AC-13)', () => {
  const cueBox = () => screen.getByRole('textbox', { name: "I'll start when… (Task 1)" })

  test('"When?" opens a field; Enter saves the cue, shows it on the row and puts focus on it', () => {
    render(<Harness initial={[task(1)]} />)
    fireEvent.click(screen.getByRole('button', { name: 'When? Start cue for Task 1' }))
    expect(cueBox()).toHaveFocus()
    expect(cueBox()).toHaveAttribute('maxLength', '80')
    expect(screen.queryByRole('button', { name: 'When? Start cue for Task 1' })).toBeNull()
    fireEvent.change(cueBox(), { target: { value: '  after lunch, at the library desk ' } })
    fireEvent.keyDown(cueBox(), { key: 'Enter' })
    const shown = screen.getByRole('button', { name: 'When: after lunch, at the library desk. Edit start cue for Task 1' })
    expect(shown).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'When? Start cue for Task 1' })).toBeNull()
  })

  test('Escape cancels and focus goes back to "When?"; blur saves', () => {
    render(<Harness initial={[task(1)]} />)
    fireEvent.click(screen.getByRole('button', { name: 'When? Start cue for Task 1' }))
    fireEvent.change(cueBox(), { target: { value: 'never mind' } })
    fireEvent.keyDown(cueBox(), { key: 'Escape' })
    expect(screen.queryByText(/never mind/)).toBeNull()
    expect(screen.getByRole('button', { name: 'When? Start cue for Task 1' })).toHaveFocus()

    fireEvent.click(screen.getByRole('button', { name: 'When? Start cue for Task 1' }))
    fireEvent.change(cueBox(), { target: { value: 'at 4pm' } })
    fireEvent.blur(cueBox())
    expect(screen.getByRole('button', { name: 'When: at 4pm. Edit start cue for Task 1' })).toBeInTheDocument()
  })

  test('editing a cue to blank clears it', () => {
    render(<Harness initial={[{ ...task(1), cue: 'after lunch' }]} />)
    fireEvent.click(screen.getByRole('button', { name: 'When: after lunch. Edit start cue for Task 1' }))
    expect(cueBox()).toHaveValue('after lunch')
    fireEvent.change(cueBox(), { target: { value: '   ' } })
    fireEvent.keyDown(cueBox(), { key: 'Enter' })
    expect(screen.queryByText(/after lunch/)).toBeNull()
    expect(screen.getByRole('button', { name: 'When? Start cue for Task 1' })).toHaveFocus()
  })

  test('Enter while an input method is composing does not save', () => {
    render(<Harness initial={[task(1)]} />)
    fireEvent.click(screen.getByRole('button', { name: 'When? Start cue for Task 1' }))
    fireEvent.change(cueBox(), { target: { value: 'あと' } })
    fireEvent.keyDown(cueBox(), { key: 'Enter', isComposing: true })
    expect(cueBox()).toHaveValue('あと')
  })

  test('a done task offers no cue and hides its old one', () => {
    render(<Harness initial={[{ ...task(1), done: true, doneAt: 1, cue: 'after lunch' }]} />)
    expect(screen.queryByRole('button', { name: /^When/ })).toBeNull()
  })
})

test('the NOW row is a short handle: a Now marker, no squares or cue of its own, its cue still editable', () => {
  render(<Harness initial={[{ ...task(1), estimate: 3, cue: 'after lunch' }, { ...task(2), estimate: 2 }]} nowId="t1" />)
  const [now, next] = screen.getAllByRole('listitem')
  expect(now.querySelector('.task__meta')).toHaveTextContent(/^Now/)
  expect(within(now).queryByText('0 pomodoros, estimate 3')).toBeNull()
  expect(within(now).queryByText('When: after lunch')).toBeNull()
  fireEvent.click(within(now).getByRole('button', { name: 'When: after lunch. Edit start cue for Task 1' }))
  expect(screen.getByRole('textbox', { name: "I'll start when… (Task 1)" })).toHaveValue('after lunch')
  expect(within(next).getByText('0 pomodoros, estimate 2')).toBeInTheDocument()
})

test('a done task offers no estimate select', () => {
  render(<Harness initial={[{ ...task(1), done: true, doneAt: 1, estimate: 2 }]} />)
  expect(screen.queryByRole('combobox', { name: 'Estimate: Task 1' })).toBeNull()
})
