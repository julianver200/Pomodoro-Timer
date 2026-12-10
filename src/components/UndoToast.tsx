import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { isTextEntry } from '../lib/useShortcuts'

export interface UndoOffer {
  /** Changes with every offer, so a new one restarts the toast. */
  n: number
  text: string
  undo: () => void
  /** Where focus goes if it was on the Undo button, which unmounts. */
  focusAfter: () => HTMLElement | null
}

export const UNDO_MS = 8000

/**
 * The last delete, clear or reset, offered back for 8 seconds. The countdown holds while the
 * pointer or focus is on the toast. Ctrl+Z (Cmd+Z) undoes too, except in a text field with text, whose own undo wins.
 */
export function UndoToast({ offer, onDone }: { offer: UndoOffer; onDone: () => void }) {
  const [held, setHeld] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (held) return
    const id = window.setTimeout(onDone, UNDO_MS)
    return () => window.clearTimeout(id)
  }, [held, onDone])

  const run = () => {
    offer.undo()
    onDone()
  }

  // However the toast goes (Undo, timeout, withdrawn), focus inside it moves on rather than to <body>.
  // A layout cleanup runs while the toast is still in the document.
  useLayoutEffect(() => {
    const el = box.current
    return () => {
      if (el?.contains(document.activeElement)) offer.focusAfter()?.focus()
    }
  }, [offer])
  const runRef = useRef(run)
  useEffect(() => {
    runRef.current = run
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z') return
      const target = e.target as Element | null
      // An empty field (say, New task after deleting the last row) has nothing of its own to undo.
      const ownUndo = isTextEntry(target) && !(target instanceof HTMLInputElement && target.value === '')
      if (e.defaultPrevented || document.querySelector('dialog[open]') || ownUndo) return
      e.preventDefault()
      runRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      ref={box}
      className="toast toast--undo"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false)
      }}
    >
      <p className="toast__text">{offer.text}</p>
      <button
        type="button"
        className="btn btn--sm btn--primary"
        aria-keyshortcuts="Control+Z Meta+Z"
        onClick={run}
      >
        Undo
      </button>
    </div>
  )
}
