import { useEffect, useRef } from 'react'

export interface ShortcutHandlers {
  toggle: () => void
  skip: () => void
  mode: (index: 0 | 1 | 2) => void
  focusView?: () => void
  extend?: () => void
  escape?: () => void
}

export const isTextEntry = (el: Element | null) =>
  el instanceof HTMLElement &&
  (el.isContentEditable ||
    el.matches('[contenteditable]:not([contenteditable=false]), input:not([type=checkbox]):not([type=radio]), textarea, select'))

const isInteractive = (el: Element | null) =>
  el instanceof HTMLElement && (isTextEntry(el) || el.matches('button, a[href], summary, input'))

/** Space = start/pause, S = skip, 1/2/3 = mode, E = +5 min, F = focus view, Escape = leave it. Stays out of the way of typing and dialogs. */
export function useShortcuts(handlers: ShortcutHandlers) {
  const ref = useRef(handlers)
  useEffect(() => {
    ref.current = handlers
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (document.querySelector('dialog[open]')) return
      const target = e.target instanceof Element ? e.target : null
      if (isTextEntry(target)) return
      const h = ref.current
      if (e.key === ' ') {
        // A focused button already activates on Space; don't toggle twice.
        if (isInteractive(target)) return
        e.preventDefault()
        h.toggle()
      } else if (e.key === 's' || e.key === 'S') {
        h.skip()
      } else if (e.key === '1' || e.key === '2' || e.key === '3') {
        h.mode((Number(e.key) - 1) as 0 | 1 | 2)
      } else if (e.key === 'f' || e.key === 'F') {
        h.focusView?.()
      } else if (e.key === 'e' || e.key === 'E') {
        h.extend?.()
      } else if (e.key === 'Escape') {
        h.escape?.()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
