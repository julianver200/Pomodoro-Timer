import { render, screen } from '@testing-library/react'
import { Pomodoros } from './Pomodoros'

const kinds = (c: HTMLElement) => [...c.querySelectorAll('.pip')].map((el) => el.className.replace('pip pip--', ''))

test('with an estimate: done squares, then the squares still to do', () => {
  const { container } = render(<Pomodoros done={2} estimate={3} />)
  expect(kinds(container)).toEqual(['done', 'done', 'todo'])
  expect(screen.getByText('2 pomodoros, estimate 3')).toBeInTheDocument()
})

test('over the estimate: extra squares use the neutral over style, never the accent', () => {
  const { container } = render(<Pomodoros done={4} estimate={3} />)
  expect(kinds(container)).toEqual(['done', 'done', 'done', 'over'])
  expect(screen.getByText('4 pomodoros, estimate 3')).toBeInTheDocument()
})

test('no estimate: one square per pomodoro, capped at 8 plus "+n"', () => {
  const { container } = render(<Pomodoros done={11} estimate={null} />)
  expect(kinds(container)).toEqual(Array(8).fill('done'))
  expect(container.querySelector('.pips__more')).toHaveTextContent('+3')
  expect(screen.getByText('11 pomodoros')).toBeInTheDocument()
})

test('nothing to show: no pomodoros and no estimate renders nothing', () => {
  const { container } = render(<Pomodoros done={0} estimate={null} />)
  expect(container).toBeEmptyDOMElement()
  render(<Pomodoros done={1} estimate={null} />)
  expect(screen.getByText('1 pomodoro')).toBeInTheDocument()
})
