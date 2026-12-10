import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import type { Task } from '../tasks/tasks'
import { EXTEND_MS, MAX_SESSION_MS, MODE_LABEL, formatTime, type Mode, type Status } from '../timer/engine'
import { Pomodoros } from './Pomodoros'

interface Props {
  mode: Mode
  status: Status
  remainingMs: number
  totalMs: number
  cycle: number
  interval: number
  nowTask: Task | undefined
  onToggle: () => void
  onSkip: () => void
  onExtend: () => void
  onFinishNow: (id: string) => void
}

export function TimerPanel(p: Props) {
  // Ticking off the last open task removes the NOW checkbox; keep keyboard focus on the timer instead of <body>.
  const primary = useRef<HTMLButtonElement>(null)
  const nowFocused = useRef(false)
  const hasNow = !!p.nowTask
  useLayoutEffect(() => {
    if (!hasNow && nowFocused.current) {
      nowFocused.current = false
      if (document.activeElement === document.body || document.activeElement === null) primary.current?.focus()
    }
  }, [hasNow])
  // At the cap the +5 button disables under a keyboard user's focus; hand focus to the primary button instead.
  const plus = useRef<HTMLButtonElement>(null)
  const capped = p.totalMs + EXTEND_MS > MAX_SESSION_MS
  useLayoutEffect(() => {
    if (capped && document.activeElement === plus.current) primary.current?.focus()
  }, [capped])
  const time = formatTime(p.remainingMs)
  const elapsed = p.totalMs > 0 ? Math.min(1, Math.max(0, 1 - p.remainingMs / p.totalMs)) : 0
  const caption =
    p.mode === 'focus'
      ? `Focus ${Math.min(p.cycle + 1, p.interval)} of ${p.interval} before the long break`
      : p.mode === 'shortBreak'
        ? 'Short break. Stand up, look away.'
        : 'Long break. You earned it.'

  return (
    <div className="timer">
      <div className="panel" style={{ '--elapsed': elapsed } as CSSProperties}>
        <div className="panel__elapsed" aria-hidden="true" />
        <p className="panel__time" role="timer" aria-label={`${MODE_LABEL[p.mode]}, ${time} left`}>
          <span aria-hidden="true">{time}</span>
        </p>
        <div className="now">
          {p.nowTask ? (
            <>
              <input
                type="checkbox"
                className="checkbox checkbox--now"
                id="now-task"
                checked={false}
                onChange={() => p.onFinishNow(p.nowTask!.id)}
                onFocus={() => (nowFocused.current = true)}
                onBlur={() => (nowFocused.current = false)}
                aria-label={`Done: ${p.nowTask.text}`}
              />
              <span className="now__label">Now</span>
              <div className="now__text">
                <label className="now__task" htmlFor="now-task">
                  {p.nowTask.text}
                </label>
                {p.nowTask.cue && <p className="now__cue">When: {p.nowTask.cue}</p>}
              </div>
              <Pomodoros done={p.nowTask.pomodoros} estimate={p.nowTask.estimate} />
            </>
          ) : (
            <>
              <span className="now__label">Now</span>
              <span className="now__task now__task--empty">Add a task to focus on</span>
            </>
          )}
        </div>
      </div>
      <div className="timer__bar">
        <div className="timer__actions">
          <button
            ref={primary}
            type="button"
            className="btn btn--primary btn--lg"
            onClick={p.onToggle}
            aria-keyshortcuts="Space"
          >
            {p.status === 'running' ? 'Pause' : p.status === 'paused' ? 'Resume' : 'Start'}
          </button>
          <button type="button" className="btn btn--lg" onClick={p.onSkip} aria-keyshortcuts="S">
            Skip
          </button>
          {p.mode === 'focus' && p.status !== 'idle' && (
            <button
              ref={plus}
              type="button"
              className="btn btn--lg"
              onClick={p.onExtend}
              disabled={capped}
              aria-keyshortcuts="E"
            >
              +5 min
            </button>
          )}
        </div>
        <p className="timer__caption">{caption}</p>
      </div>
    </div>
  )
}
