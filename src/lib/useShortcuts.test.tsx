import { fireEvent, render } from '@testing-library/react'
import { vi } from 'vitest'
import { useShortcuts, type ShortcutHandlers } from './useShortcuts'

function Harness(props: ShortcutHandlers) {
  useShortcuts(props)
  return (
    <div>
      <input aria-label="task" />
      <span data-testid="edit" contentEditable suppressContentEditableWarning>
        t
      </span>
      <button>btn</button>
    </div>
  )
}

const setup = () => {
  const h = { toggle: vi.fn(), skip: vi.fn(), mode: vi.fn() }
  const view = render(<Harness {...h} />)
  return { h, view }
}

test('Space, S and 1/2/3 call their handlers', () => {
  const { h } = setup()
  fireEvent.keyDown(document.body, { key: ' ' })
  fireEvent.keyDown(document.body, { key: 's' })
  fireEvent.keyDown(document.body, { key: '3' })
  expect(h.toggle).toHaveBeenCalledTimes(1)
  expect(h.skip).toHaveBeenCalledTimes(1)
  expect(h.mode).toHaveBeenCalledWith(2)
})

test('ignored while typing, editing a task, with modifiers, or with a dialog open', () => {
  const { h, view } = setup()
  fireEvent.keyDown(view.getByLabelText('task'), { key: 's' })
  fireEvent.keyDown(view.getByTestId('edit'), { key: ' ' })
  fireEvent.keyDown(document.body, { key: 's', ctrlKey: true })
  const dialog = document.createElement('dialog')
  dialog.setAttribute('open', '')
  document.body.append(dialog)
  fireEvent.keyDown(document.body, { key: ' ' })
  dialog.remove()
  expect(h.toggle).not.toHaveBeenCalled()
  expect(h.skip).not.toHaveBeenCalled()
})

test('Space on a focused button is left to the button (no double toggle)', () => {
  const { h, view } = setup()
  fireEvent.keyDown(view.getByText('btn'), { key: ' ' })
  expect(h.toggle).not.toHaveBeenCalled()
})

test('F toggles the focus view and Escape leaves it, but not while typing or with a modifier', () => {
  const h = { toggle: vi.fn(), skip: vi.fn(), mode: vi.fn(), focusView: vi.fn(), escape: vi.fn() }
  const { getByLabelText } = render(<Harness {...h} />)
  fireEvent.keyDown(document.body, { key: 'f' })
  fireEvent.keyDown(document.body, { key: 'F' })
  fireEvent.keyDown(document.body, { key: 'Escape' })
  fireEvent.keyDown(getByLabelText('task'), { key: 'f' })
  fireEvent.keyDown(document.body, { key: 'f', ctrlKey: true })
  fireEvent.keyDown(document.body, { key: 'f', metaKey: true })
  expect(h.focusView).toHaveBeenCalledTimes(2)
  expect(h.escape).toHaveBeenCalledTimes(1)
})

test('E adds five minutes, but not while typing or with a modifier', () => {
  const h = { toggle: vi.fn(), skip: vi.fn(), mode: vi.fn(), extend: vi.fn() }
  const { getByLabelText } = render(<Harness {...h} />)
  fireEvent.keyDown(document.body, { key: 'e' })
  fireEvent.keyDown(document.body, { key: 'E' })
  fireEvent.keyDown(getByLabelText('task'), { key: 'e' })
  fireEvent.keyDown(document.body, { key: 'e', altKey: true })
  expect(h.extend).toHaveBeenCalledTimes(2)
})
