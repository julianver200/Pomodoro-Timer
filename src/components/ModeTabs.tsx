import { MODES, MODE_LABEL, type Mode } from '../timer/engine'

export function ModeTabs({ mode, onSelect, inert }: { mode: Mode; onSelect: (m: Mode) => void; inert?: boolean }) {
  return (
    <div className="modes" role="group" aria-label="Session type" inert={inert}>
      {MODES.map((m, i) => (
        <button
          key={m}
          type="button"
          className="mode"
          data-mode={m}
          aria-pressed={m === mode}
          aria-keyshortcuts={String(i + 1)}
          onClick={() => onSelect(m)}
        >
          {MODE_LABEL[m]}
        </button>
      ))}
    </div>
  )
}
