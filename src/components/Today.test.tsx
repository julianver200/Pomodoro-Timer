import { render, screen } from '@testing-library/react'
import { Today } from './Today'

const counts = (focus: number, shortBreak = 0) => ({ day: '2026-12-10', focus, shortBreak, longBreak: 0 })

test('squares present on load are still; new ones stamp in, including the first after a reset', () => {
  const { container, rerender } = render(<Today counts={counts(2, 1)} onReset={() => {}} />)
  const fresh = () => [...container.querySelectorAll('.sq--new')].map((el) => el.className)
  expect(fresh()).toEqual([])
  rerender(<Today counts={counts(3, 1)} onReset={() => {}} />)
  expect(fresh()).toEqual(['sq sq--focus sq--new']) // the new focus square, not the shifted short one
  rerender(<Today counts={counts(0)} onReset={() => {}} />)
  rerender(<Today counts={counts(1)} onReset={() => {}} />)
  expect(fresh()).toEqual(['sq sq--focus sq--new'])
})

test('with no goal, there is no goal line', () => {
  render(<Today counts={counts(2)} onReset={() => {}} goal={0} />)
  expect(screen.queryByText(/^Goal:/)).toBeNull()
})

test('a goal shows today’s focus sessions against it, and marks it reached (AC-4, AC-5)', () => {
  const { rerender } = render(<Today counts={counts(1)} onReset={() => {}} goal={3} />)
  const line = screen.getByText('Goal: 1 of 3 focus sessions')
  expect(line).not.toHaveAttribute('data-reached')
  rerender(<Today counts={counts(3)} onReset={() => {}} goal={3} />)
  expect(screen.getByText('Goal: 3 of 3 focus sessions · reached')).toHaveAttribute('data-reached')
  rerender(<Today counts={counts(5)} onReset={() => {}} goal={3} />)
  expect(screen.getByText('Goal: 5 of 3 focus sessions · reached')).toBeInTheDocument()
  rerender(<Today counts={{ ...counts(0), day: '2026-12-11' }} onReset={() => {}} goal={3} />)
  expect(screen.getByText('Goal: 0 of 3 focus sessions')).toBeInTheDocument()
})

test('the within-estimate line shows only when tasks with an estimate were finished today (AC-8)', () => {
  const { rerender } = render(<Today counts={counts(0)} onReset={() => {}} within={0} finished={0} />)
  expect(screen.queryByText(/Within estimate/)).toBeNull()
  rerender(<Today counts={counts(0)} onReset={() => {}} within={2} finished={3} />)
  expect(screen.getByText('Within estimate: 2 of 3 finished today')).toBeInTheDocument()
})
