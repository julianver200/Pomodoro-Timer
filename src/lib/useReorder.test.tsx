import { act, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { vi } from 'vitest'
import { targetIndex, useReorder } from './useReorder'

const ROW = 50
const rows = [0, 1, 2].map((i) => ({ top: i * ROW, height: ROW }))

test('targetIndex: the row lands after every other row whose middle is above the pointer', () => {
  expect(targetIndex(10, rows, 2)).toBe(0) // drag the last row to the top
  expect(targetIndex(140, rows, 0)).toBe(2) // drag the first row to the bottom
  expect(targetIndex(60, rows, 1)).toBe(1) // in place
  expect(targetIndex(-500, rows, 1)).toBe(0)
  expect(targetIndex(9999, rows, 1)).toBe(2)
})

function List({ onMove, ids = ['a', 'b', 'c'] }: { onMove: (id: string, to: number) => void; ids?: string[] }) {
  const ref = useRef<HTMLUListElement>(null)
  const { drag, handleProps } = useReorder({ ids, listRef: ref, onMove })
  return (
    <ul ref={ref} data-dragging={drag?.id ?? ''}>
      {ids.map((id) => (
        <li key={id}>
          <button aria-label={`Move ${id}`} {...handleProps(id)} />
        </li>
      ))}
    </ul>
  )
}

const layout = () => {
  const list = screen.getByRole('list')
  list.getBoundingClientRect = () => ({ top: 0, bottom: 3 * ROW, left: 0, right: 300, height: 3 * ROW, width: 300 }) as DOMRect
  ;[...list.children].forEach((li, i) => {
    li.getBoundingClientRect = () => ({ top: i * ROW, bottom: (i + 1) * ROW, left: 0, right: 300, height: ROW, width: 300 }) as DOMRect
  })
}

test.each(['mouse', 'touch', 'pen'])('dragging with %s moves the row', (pointerType) => {
  const onMove = vi.fn()
  render(<List onMove={onMove} />)
  layout()
  const handle = screen.getByRole('button', { name: 'Move c' })
  fireEvent.pointerDown(handle, { pointerType, button: 0, pointerId: 1, clientX: 10, clientY: 125 })
  fireEvent.pointerMove(handle, { pointerType, pointerId: 1, clientX: 10, clientY: 10 })
  fireEvent.pointerUp(handle, { pointerType, pointerId: 1, clientX: 10, clientY: 10 })
  expect(onMove).toHaveBeenCalledWith('c', 0)
})

test('dropping outside the list, in place, or after Escape does nothing', () => {
  const onMove = vi.fn()
  render(<List onMove={onMove} />)
  layout()
  const handle = screen.getByRole('button', { name: 'Move a' })
  const down = () => fireEvent.pointerDown(handle, { pointerType: 'mouse', button: 0, pointerId: 1, clientX: 10, clientY: 25 })

  down()
  fireEvent.pointerUp(handle, { pointerType: 'mouse', pointerId: 1, clientX: 900, clientY: 140 }) // outside, to the right
  down()
  fireEvent.pointerUp(handle, { pointerType: 'mouse', pointerId: 1, clientX: 10, clientY: 30 }) // in place
  down()
  expect(screen.getByRole('list')).toHaveAttribute('data-dragging', 'a')
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.getByRole('list')).toHaveAttribute('data-dragging', '')
  fireEvent.pointerUp(handle, { pointerType: 'mouse', pointerId: 1, clientX: 10, clientY: 140 })
  expect(onMove).not.toHaveBeenCalled()
})

test('Alt+↑/↓ moves one place, and stops at the ends', () => {
  const onMove = vi.fn()
  render(<List onMove={onMove} />)
  fireEvent.keyDown(screen.getByRole('button', { name: 'Move b' }), { key: 'ArrowDown', altKey: true })
  expect(onMove).toHaveBeenLastCalledWith('b', 2)
  fireEvent.keyDown(screen.getByRole('button', { name: 'Move a' }), { key: 'ArrowUp', altKey: true })
  fireEvent.keyDown(screen.getByRole('button', { name: 'Move c' }), { key: 'ArrowDown', altKey: true })
  fireEvent.keyDown(screen.getByRole('button', { name: 'Move c' }), { key: 'ArrowDown' }) // no Alt
  expect(onMove).toHaveBeenCalledTimes(1)
})

test('a drag is dropped when another tab changes the list, or when pointer capture is lost', () => {
  const onMove = vi.fn()
  const { rerender } = render(<List onMove={onMove} />)
  layout()
  const down = (name: string) =>
    fireEvent.pointerDown(screen.getByRole('button', { name }), { pointerType: 'mouse', button: 0, pointerId: 1, clientY: 25 })

  down('Move a')
  rerender(<List onMove={onMove} ids={['b', 'a', 'c']} />)
  expect(screen.getByRole('list')).toHaveAttribute('data-dragging', '')

  down('Move a')
  fireEvent.lostPointerCapture(screen.getByRole('button', { name: 'Move a' }), { pointerId: 1 })
  expect(screen.getByRole('list')).toHaveAttribute('data-dragging', '')
  expect(onMove).not.toHaveBeenCalled()
})

describe('edge scrolling in a list that scrolls', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f']
  let frames: FrameRequestCallback[] = []
  const runFrames = (n: number) =>
    act(() => {
      for (let i = 0; i < n; i++) {
        const queued = frames
        frames = []
        queued.forEach((cb) => cb(0))
      }
    })

  beforeEach(() => {
    frames = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb))
    vi.stubGlobal('cancelAnimationFrame', () => {})
  })
  afterEach(() => vi.unstubAllGlobals())

  /** Six rows in a 150px window (three rows), scrolled down by `start`. Row positions follow scrollTop. */
  const scrolled = (start: number) => {
    const list = screen.getByRole('list')
    let top = start
    Object.defineProperties(list, {
      scrollTop: { get: () => top, set: (v: number) => {
          top = Math.max(0, Math.min(150, v))
        }, configurable: true },
      scrollHeight: { value: 300, configurable: true },
      clientHeight: { value: 150, configurable: true },
    })
    list.getBoundingClientRect = () => ({ top: 0, bottom: 150, left: 0, right: 300, height: 150, width: 300 }) as DOMRect
    ;[...list.children].forEach((li, i) => {
      li.getBoundingClientRect = () => ({ top: i * ROW - top, bottom: (i + 1) * ROW - top, left: 0, right: 300, height: ROW, width: 300 }) as DOMRect
    })
    return list
  }
  const opts = (clientY: number) => ({ pointerType: 'touch', button: 0, pointerId: 1, clientX: 10, clientY })

  test('pressing and holding a grip by the edge, without moving, neither scrolls nor reorders', () => {
    const onMove = vi.fn()
    render(<List onMove={onMove} ids={ids} />)
    const list = scrolled(100) // row c (index 2) is the top visible row
    const handle = screen.getByRole('button', { name: 'Move c' })
    fireEvent.pointerDown(handle, opts(10))
    fireEvent.pointerMove(handle, opts(12)) // touch jitter
    runFrames(30)
    expect(list.scrollTop).toBe(100)
    fireEvent.pointerUp(handle, opts(12))
    expect(onMove).not.toHaveBeenCalled()
  })

  test('dragging to the top edge scrolls up and drops above the rows scrolled into view', () => {
    const onMove = vi.fn()
    render(<List onMove={onMove} ids={ids} />)
    const list = scrolled(100)
    const handle = screen.getByRole('button', { name: 'Move d' })
    fireEvent.pointerDown(handle, opts(75))
    fireEvent.pointerMove(handle, opts(5))
    runFrames(30)
    expect(list.scrollTop).toBe(0)
    fireEvent.pointerUp(handle, opts(5))
    expect(onMove).toHaveBeenCalledWith('d', 0)
  })
})
