import { useCallback, useEffect, useRef } from 'react'
import { playClick } from './alerts'

const TOGGLES = 'input[type=checkbox], input[type=radio]'

/** A button, checkbox or radio, or the label of a checkbox or radio; never a disabled one. */
function pressable(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null
  const direct = target.closest(`button, ${TOGGLES}`)
  const el = direct ?? target.closest('label')?.control ?? null
  if (!el || !el.matches(`button, ${TOGGLES}`) || el.matches(':disabled')) return null
  return el
}

/**
 * Pops on presses of buttons and checkboxes, by pointer (on press, not release) or by Enter/Space.
 * Returns `click` for keyboard shortcuts, which have no pressed element.
 */
export function useClicks(on: boolean, volume: number): () => void {
  const latest = useRef({ on, volume })
  useEffect(() => {
    latest.current = { on, volume }
  })

  const click = useCallback(() => {
    if (latest.current.on) playClick(latest.current.volume)
  }, [])

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      if (e.button === 0 && pressable(e.target)) click()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const el = pressable(e.target)
      // Enter presses a button; Space presses a button or toggles a checkbox.
      if (el && (e.key === ' ' || (e.key === 'Enter' && el.matches('button')))) click()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [click])

  return click
}
