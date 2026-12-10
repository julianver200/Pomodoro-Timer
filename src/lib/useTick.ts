import { useEffect, useRef } from 'react'
import { playTick } from './alerts'

/**
 * A tick each time the displayed second changes, while `enabled` (sound and tick on, a focus
 * session running). Silent at volume 0 and in a hidden tab, and it never plays missed seconds.
 */
export function useTick(enabled: boolean, remainingMs: number, volume: number): void {
  const second = Math.ceil(remainingMs / 1000)
  const last = useRef<number | null>(null)

  useEffect(() => {
    if (!enabled || volume <= 0) {
      last.current = null
      return
    }
    if (last.current !== null && second !== last.current && document.visibilityState === 'visible') playTick(volume)
    last.current = second
  }, [enabled, second, volume])
}
