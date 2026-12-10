import { MAX_ESTIMATE } from '../tasks/tasks'

const OPTIONS = Array.from({ length: MAX_ESTIMATE }, (_, i) => i + 1)

/** Planned pomodoros for a task: none, or 1–8. */
export function EstimateSelect({
  value,
  onChange,
  label,
  className = '',
}: {
  value: number | null
  onChange: (estimate: number | null) => void
  label: string
  className?: string
}) {
  return (
    <span className="select">
      <select
        className={`estimate ${className}`}
        aria-label={label}
        title={label}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
      >
        <option value="">Est –</option>
        {OPTIONS.map((n) => (
          <option key={n} value={n}>
            Est {n}
          </option>
        ))}
      </select>
    </span>
  )
}
