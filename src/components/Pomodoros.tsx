const MAX_PIPS = 8

type Pip = 'done' | 'todo' | 'over'

/** A task's pomodoros as pixel squares against its estimate, with a text equivalent for screen readers. */
export function Pomodoros({ done, estimate }: { done: number; estimate: number | null }) {
  if (done === 0 && estimate === null) return null

  const pips: Pip[] =
    estimate === null
      ? Array<Pip>(Math.min(done, MAX_PIPS)).fill('done')
      : [
          ...Array<Pip>(Math.min(done, estimate)).fill('done'),
          ...Array<Pip>(Math.max(0, estimate - done)).fill('todo'),
          ...Array<Pip>(Math.min(Math.max(0, done - estimate), MAX_PIPS)).fill('over'),
        ]
  const hidden = estimate === null ? done - pips.length : Math.max(0, done - estimate - MAX_PIPS)
  const label = `${done} ${done === 1 ? 'pomodoro' : 'pomodoros'}${estimate === null ? '' : `, estimate ${estimate}`}`

  return (
    <span className="pips">
      <span className="sr-only">{label}</span>
      {pips.map((kind, i) => (
        <i key={i} className={`pip pip--${kind}`} aria-hidden="true" />
      ))}
      {hidden > 0 && (
        <span className="pips__more" aria-hidden="true">
          +{hidden}
        </span>
      )}
    </span>
  )
}
