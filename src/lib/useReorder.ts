import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

interface Row {
  top: number
  height: number
}

/**
 * Where a dragged row lands: the number of other rows whose middle is above the pointer.
 * The result is the row's index after the move, so dropping in place returns `from`.
 */
export function targetIndex(pointerY: number, rows: Row[], from: number): number {
  let before = 0
  rows.forEach((r, i) => {
    if (i !== from && pointerY > r.top + r.height / 2) before++
  })
  return before
}

const readRows = (list: HTMLElement | null): Row[] =>
  [...(list?.children ?? [])].map((el) => {
    const r = el.getBoundingClientRect()
    return { top: r.top, height: r.height }
  })

/** How close to the list's top or bottom edge (px) a dragged row must be to scroll the list. */
const EDGE = 40
/** How far (px) the pointer must move before edge scrolling starts. */
const ARM_PX = 6

interface Drag {
  id: string
  from: number
  to: number
}

/**
 * Reorders a list by dragging a handle (mouse, touch and pen through Pointer Events) or with
 * Alt+↑/↓ on the handle. Escape cancels a drag; dropping outside the list or in place does nothing.
 */
export function useReorder({
  ids,
  listRef,
  onMove,
}: {
  ids: string[]
  listRef: React.RefObject<HTMLElement | null>
  onMove: (id: string, to: number) => void
}) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragRef = useRef<Drag | null>(null)
  const update = (next: Drag | null) => {
    dragRef.current = next
    setDrag(next)
  }

  useEffect(() => {
    if (!drag) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        update(null)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drag])

  // While dragging in a list that scrolls, holding the pointer near its top or bottom edge scrolls it.
  // It arms only once the pointer has moved, so pressing and holding a grip by an edge never scrolls (or reorders).
  // Each frame also re-reads the target, so the drop line follows a wheel scroll mid-drag.
  const pointer = useRef<{ startY: number; y: number; armed: boolean } | null>(null)
  const dragging = drag !== null
  useEffect(() => {
    if (!dragging || typeof requestAnimationFrame === 'undefined') return
    let frame = requestAnimationFrame(function step() {
      const list = listRef.current
      const p = pointer.current
      const d = dragRef.current
      if (list && d && p?.armed) {
        const r = list.getBoundingClientRect()
        const into = p.y < r.top + EDGE ? p.y - (r.top + EDGE) : p.y > r.bottom - EDGE ? p.y - (r.bottom - EDGE) : 0
        if (into && list.scrollHeight > list.clientHeight) list.scrollTop += Math.max(-12, Math.min(12, into / 3))
        const to = targetIndex(p.y, readRows(list), d.from)
        if (to !== d.to) update({ ...d, to })
      }
      frame = requestAnimationFrame(step)
    })
    return () => {
      cancelAnimationFrame(frame)
      pointer.current = null
    }
  }, [dragging, listRef])

  // Another tab replaced or reordered the list mid-drag: the start index is stale, so drop the drag.
  const idsKey = ids.join(' ')
  useEffect(() => {
    if (dragRef.current) update(null)
  }, [idsKey])

  const rows = () => readRows(listRef.current)

  const insideList = (x: number, y: number) => {
    const r = listRef.current?.getBoundingClientRect()
    return !!r && x >= r.left && x <= r.right && y >= r.top - 24 && y <= r.bottom + 24
  }

  const handleProps = (id: string) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      e.preventDefault()
      e.currentTarget.setPointerCapture?.(e.pointerId)
      const from = ids.indexOf(id)
      pointer.current = { startY: e.clientY, y: e.clientY, armed: false }
      update({ id, from, to: from })
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = dragRef.current
      if (!d || d.id !== id) return
      const p = pointer.current
      if (p) {
        p.y = e.clientY
        p.armed ||= Math.abs(e.clientY - p.startY) > ARM_PX
      }
      const to = targetIndex(e.clientY, rows(), d.from)
      if (to !== d.to) update({ ...d, to })
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const d = dragRef.current
      if (!d || d.id !== id) return
      update(null)
      const to = targetIndex(e.clientY, rows(), d.from)
      if (to !== d.from && insideList(e.clientX, e.clientY)) onMove(id, to)
    },
    onPointerCancel: () => update(null),
    // The handle unmounted or capture was taken away: never leave the list stuck in drag mode.
    onLostPointerCapture: () => {
      if (dragRef.current?.id === id) update(null)
    },
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
      e.preventDefault()
      const from = ids.indexOf(id)
      const to = from + (e.key === 'ArrowUp' ? -1 : 1)
      if (to >= 0 && to < ids.length) onMove(id, to)
    },
  })

  return { drag, handleProps }
}
