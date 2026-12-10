import { memo, useState } from 'react'
import type { Counts } from '../timer/engine'

const MAX_SQUARES = 24
const KINDS = [
  ['focus', 'focus'],
  ['shortBreak', 'short'],
  ['longBreak', 'long'],
] as const

type Tally = Pick<Counts, 'focus' | 'shortBreak' | 'longBreak'>

/** Memoised: its counts change only when a session ends or the day is reset. */
export const Today = memo(function Today({
  counts,
  caption = '',
  onReset,
  goal = 0,
  within = 0,
  finished = 0,
  inert = false,
}: {
  counts: Counts
  /** The cycle caption (see cycleCaption); empty prints nothing. */
  caption?: string
  onReset: () => void
  /** Focus sessions to aim for today; 0 hides the goal line. */
  goal?: number
  /** Tasks with an estimate checked off today, and how many of them came in within it. */
  within?: number
  finished?: number
  /** Hidden from interaction while the focus view is open. */
  inert?: boolean
}) {
  // Squares present on first render don't animate; later ones stamp in. The baseline drops when
  // the counts do (Reset today, midnight) so the next square after a reset stamps too.
  const [base, setBase] = useState<Tally>(counts)
  if (KINDS.some(([k]) => counts[k] < base[k])) {
    setBase({
      focus: Math.min(base.focus, counts.focus),
      shortBreak: Math.min(base.shortBreak, counts.shortBreak),
      longBreak: Math.min(base.longBreak, counts.longBreak),
    })
  }
  const squares = KINDS.flatMap(([k, cls]) =>
    Array.from({ length: counts[k] }, (_, i) => ({ key: `${cls}-${i}`, cls, isNew: i >= base[k] })),
  )
  const shown = squares.slice(0, MAX_SQUARES)

  return (
    <section className="today" aria-labelledby="today-h" inert={inert}>
      <h2 id="today-h" className="heading">Today</h2>
      <div className="today__body">
        {shown.length > 0 ? (
          <>
            <div className="squares" aria-hidden="true">
              {shown.map((q) => (
                <i key={q.key} className={`sq sq--${q.cls}${q.isNew ? ' sq--new' : ''}`} />
              ))}
              {squares.length > MAX_SQUARES && <span className="squares__more">+{squares.length - MAX_SQUARES}</span>}
            </div>
            {/* The squares are drawn for the eye; this is what a screen reader gets. */}
            <p className="sr-only">
              Focus {counts.focus} · Short {counts.shortBreak} · Long {counts.longBreak}
            </p>
          </>
        ) : (
          <p className="today__empty">No sessions yet today.</p>
        )}
        {caption && <p className="today__caption">{caption}</p>}
        {goal > 0 && (
          <p className="today__goal label" data-reached={counts.focus >= goal || undefined}>
            Goal: {counts.focus} of {goal} focus sessions{counts.focus >= goal && ' · reached'}
          </p>
        )}
        {finished > 0 && (
          <p className="today__estimates label">
            Within estimate: {within} of {finished} finished today
          </p>
        )}
      </div>
      <button type="button" className="link today__reset" onClick={onReset}>
        Reset today
      </button>
    </section>
  )
})
