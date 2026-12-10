import { useEffect, useRef, useState } from 'react'
import type { Face } from '../brand/tomato'
import { TomatoLogo } from './TomatoLogo'

/** The bar shown above the timer in the focus view: a heading that takes focus, Full screen and Exit. */
export function FocusView({ onExit, face }: { onExit: () => void; face: Face }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [full, setFull] = useState(() => !!document.fullscreenElement)
  const canFull = document.fullscreenEnabled === true

  useEffect(() => heading.current?.focus(), [])

  // Leaving full screen with the browser's own control keeps the view; only the button label changes.
  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else void document.documentElement.requestFullscreen().catch(() => {})
  }

  return (
    <div className="focusbar">
      <div className="brand">
        <TomatoLogo face={face} />
        <h2 ref={heading} tabIndex={-1} className="label focusbar__title">
          Focus view
        </h2>
      </div>
      <div className="focusbar__actions">
        {canFull && (
          <button type="button" className="btn btn--sm" onClick={toggleFull}>
            {full ? 'Exit full screen' : 'Full screen'}
          </button>
        )}
        <button type="button" className="btn btn--sm" onClick={onExit} aria-label="Exit focus view" aria-keyshortcuts="F Escape">
          Exit
        </button>
      </div>
    </div>
  )
}
