import { useCallback, useEffect, useRef, useState } from 'react'
import {
  MODE_LABEL,
  formatTime,
  remaining,
  step,
  type Mode,
  type StepResult,
  type TimerAction,
  type TimerSettings,
  type TimerState,
} from './engine'

const APP_TITLE = 'Tomato'

/**
 * Drives the pure engine with the real clock. Time left always comes from
 * `endsAt`, so throttled background tabs never drift; ticks only refresh it.
 */
export type Ended = NonNullable<StepResult['ended']>

export function useTimer(
  initial: TimerState,
  settings: TimerSettings,
  /** A live completion: the mode that finished and the state after it. */
  onComplete: (finished: Mode, state: TimerState) => void,
  onEnded?: (ended: Ended) => void,
) {
  const [boot] = useState(() => step(initial, { type: 'restore', now: Date.now() }, settings))
  const [state, setState] = useState(boot.state)
  const bootEnded = useRef(boot.ended)
  const onEndedRef = useRef(onEnded)
  const [now, setNow] = useState(Date.now)
  const stateRef = useRef(state)
  const settingsRef = useRef(settings)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onCompleteRef.current = onComplete
    onEndedRef.current = onEnded
  }, [onComplete, onEnded])

  // A session that finished while the app was closed is reported once (the ref survives StrictMode's re-run).
  useEffect(() => {
    const ended = bootEnded.current
    bootEnded.current = null
    if (ended) onEndedRef.current?.(ended)
  }, [])

  const dispatch = useCallback((action: TimerAction) => {
    const result = step(stateRef.current, action, settingsRef.current)
    if (result.state !== stateRef.current) {
      stateRef.current = result.state
      setState(result.state)
    }
    setNow(Date.now())
    if (result.ended) onEndedRef.current?.(result.ended)
    if (result.completed) onCompleteRef.current(result.completed, result.state)
    return result.state
  }, [])

  useEffect(() => {
    settingsRef.current = settings
    dispatch({ type: 'settingsChanged' })
  }, [settings, dispatch])

  const running = state.status === 'running'
  useEffect(() => {
    const tick = () => dispatch({ type: 'tick', now: Date.now() })
    // Fast while running; slow otherwise, just to roll the day at midnight.
    const id = window.setInterval(tick, running ? 250 : 30_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [running, dispatch])

  const remainingMs = remaining(state, now)

  useEffect(() => {
    document.title = state.status === 'idle' ? APP_TITLE : `${formatTime(remainingMs)} · ${MODE_LABEL[state.mode]}`
  }, [state.status, state.mode, remainingMs])

  useEffect(() => () => void (document.title = APP_TITLE), [])

  return {
    state,
    remainingMs,
    toggle: useCallback(
      () => dispatch({ type: stateRef.current.status === 'running' ? 'pause' : 'start', now: Date.now() }),
      [dispatch],
    ),
    skip: useCallback(() => dispatch({ type: 'skip', now: Date.now() }), [dispatch]),
    /** +5 min. Returns the new time left, or null when nothing changed (break, idle, cap, run out). */
    extend: useCallback(() => {
      const before = stateRef.current
      const now = Date.now()
      const after = dispatch({ type: 'extend', now })
      return after === before ? null : remaining(after, now)
    }, [dispatch]),
    /** Switches mode; returns the state from before and the one after, for Undo. */
    switchMode: useCallback(
      (mode: Mode) => {
        const before = stateRef.current
        return { before, after: dispatch({ type: 'switchMode', mode }) }
      },
      [dispatch],
    ),
    /** Resets today; returns the state from before and the one after, for Undo. */
    reset: useCallback(() => {
      const before = stateRef.current
      return { before, after: dispatch({ type: 'reset', now: Date.now() }) }
    }, [dispatch]),
    undo: useCallback((state: TimerState) => void dispatch({ type: 'undo', state, now: Date.now() }), [dispatch]),
  }
}
