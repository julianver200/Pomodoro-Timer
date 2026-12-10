import { fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import { RecallCard } from './RecallCard'

const setup = (taskText: string | null = 'Read chapter 4') => {
  const onSave = vi.fn()
  const onClose = vi.fn()
  render(<RecallCard taskText={taskText} onSave={onSave} onClose={onClose} />)
  return { onSave, onClose }
}
const box = () => screen.getByRole('textbox', { name: 'What did you just learn?' })

test('asks what was learned, names the task it saves to, and saves the text (AC-9, AC-10)', () => {
  const { onSave } = setup()
  expect(screen.getByRole('region', { name: 'What did you just learn?' })).toBeInTheDocument()
  expect(screen.getByText('Read chapter 4')).toBeInTheDocument()
  fireEvent.change(box(), { target: { value: 'Mitosis has four phases' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(onSave).toHaveBeenCalledWith('Mitosis has four phases')
})

test('Skip and Escape close it without saving', () => {
  const { onSave, onClose } = setup()
  fireEvent.change(box(), { target: { value: 'draft' } })
  fireEvent.click(screen.getByRole('button', { name: 'Skip note' }))
  fireEvent.keyDown(box(), { key: 'Escape' })
  expect(onClose).toHaveBeenCalledTimes(2)
  expect(onSave).not.toHaveBeenCalled()
})

test('the text is capped at 500 characters, with a count shown near the cap', () => {
  setup()
  expect(box()).toHaveAttribute('maxLength', '500')
  fireEvent.change(box(), { target: { value: 'x'.repeat(449) } })
  expect(screen.queryByText(/\/ 500/)).toBeNull()
  fireEvent.change(box(), { target: { value: 'x'.repeat(450) } })
  expect(screen.getByText('450 / 500')).toBeInTheDocument()
})

test('when the task was deleted, it says so and offers only Close', () => {
  const { onClose } = setup(null)
  expect(screen.getByText('Task was deleted.')).toBeInTheDocument()
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalled()
})

test('the text box is described by the hint that names the task it saves to', () => {
  setup()
  expect(box()).toHaveAccessibleDescription(/Saved to Read chapter 4/)
})
