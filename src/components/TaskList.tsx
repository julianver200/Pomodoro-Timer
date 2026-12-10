import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react'
import { useReorder } from '../lib/useReorder'
import { MAX_CUE_LENGTH, MAX_TASK_LENGTH, type Note, type Task, type TaskAction } from '../tasks/tasks'
import { EstimateSelect } from './EstimateSelect'
import { Pomodoros } from './Pomodoros'
import { TomatoLogo } from './TomatoLogo'

interface Props {
  tasks: Task[]
  /** The task shown as NOW in the timer panel; marked in the list. */
  nowId: string | undefined
  dispatch: Dispatch<TaskAction>
  /** Says something in the app's polite live region. */
  announce: (text: string) => void
}

type HandleProps = ReturnType<ReturnType<typeof useReorder>['handleProps']>

/** Rows shown before the list scrolls. */
export const VISIBLE_TASKS = 4
/** Where the layout has a side column (app.css); below it the list grows with the page. */
const TWO_COLUMNS = '(min-width: 1024px)'

/** Memoised: the timer re-renders the app 4×/s while running, and none of that changes the list. */
export const TaskList = memo(function TaskList({ tasks, nowId, dispatch, announce }: Props) {
  const [draft, setDraft] = useState('')
  const listRef = useRef<HTMLUListElement>(null)
  // After a keyboard move the row's DOM node moves too; put focus back on its handle.
  const refocusId = useRef<string | null>(null)
  const { drag, handleProps } = useReorder({
    ids: tasks.map((t) => t.id),
    listRef,
    onMove: (id, to) => {
      const task = tasks.find((t) => t.id === id)
      dispatch({ type: 'move', id, to })
      refocusId.current = id
      if (task) announce(`${task.text}: position ${to + 1} of ${tasks.length}`)
    },
  })

  useEffect(() => {
    const id = refocusId.current
    if (!id) return
    refocusId.current = null
    const handle = listRef.current?.querySelector<HTMLElement>(`[data-handle="${CSS.escape(id)}"]`)
    if (!handle) return
    if (document.activeElement !== handle) handle.focus()
    // Moving up keeps the focused node in place (React moves its neighbour), so focus alone may not scroll it into view.
    handle.closest('li')?.scrollIntoView?.({ block: 'nearest' })
  }, [tasks])

  // The drop line sits before the row the task will land on (or after the last one).
  const dropLine = (i: number): 'before' | 'after' | undefined => {
    if (!drag || drag.to === drag.from) return undefined
    if (drag.to < drag.from) return i === drag.to ? 'before' : undefined
    return i === drag.to ? 'after' : undefined
  }
  // Past VISIBLE_TASKS rows the list scrolls. Rows wrap long text, so the cap is measured, not fixed.
  const revealLast = useRef(false)
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    // Only the two-column layout caps the list; on one column the page itself scrolls, so a list inside it shouldn't.
    const wide = typeof window.matchMedia === 'function' ? window.matchMedia(TWO_COLUMNS) : null
    const fit = () => {
      const last = list.children[VISIBLE_TASKS - 1] as HTMLElement | undefined
      const scrolls = list.children.length > VISIBLE_TASKS && !!last && (wide?.matches ?? true)
      list.toggleAttribute('data-scroll', scrolls)
      // Measured after data-scroll is set, since its side padding can rewrap rows. Rows have fractional heights,
      // so measure the 4th row's bottom exactly and round up rather than add two rounded offsets.
      list.style.maxHeight = scrolls
        ? `${Math.ceil(last.getBoundingClientRect().bottom - list.getBoundingClientRect().top + list.scrollTop)}px`
        : ''
    }
    fit()
    if (revealLast.current) {
      revealLast.current = false
      list.scrollTop = list.scrollHeight // a new task is added at the bottom: show it
    }
    wide?.addEventListener('change', fit)
    if (typeof ResizeObserver === 'undefined') return () => wide?.removeEventListener('change', fit)
    const ro = new ResizeObserver(fit)
    for (const row of [...list.children].slice(0, VISIBLE_TASKS)) ro.observe(row)
    return () => {
      ro.disconnect()
      wide?.removeEventListener('change', fit)
    }
  }, [tasks])

  const [estimate, setEstimate] = useState<number | null>(null)
  const done = tasks.filter((t) => t.done).length

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft.trim()) return
    dispatch({ type: 'add', text: draft, estimate })
    revealLast.current = true
    setDraft('')
    setEstimate(null)
  }

  return (
    <section className="tasks" aria-labelledby="tasks-h">
      <h2 id="tasks-h" className="heading">
        Tasks
      </h2>
      <form className="tasks__form" onSubmit={submit}>
        <input
          className="input"
          aria-label="New task"
          placeholder="Add a task…"
          maxLength={MAX_TASK_LENGTH}
          autoComplete="off"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <EstimateSelect
          value={estimate}
          onChange={setEstimate}
          label="Estimate for the new task"
          className="estimate--form"
        />
        <button type="submit" className="btn btn--primary" disabled={!draft.trim()}>
          Add
        </button>
      </form>
      {tasks.length === 0 ? (
        <div className="tasks__empty">
          <TomatoLogo face="idle" size={64} />
          <p>Nothing yet. The first open task becomes NOW.</p>
        </div>
      ) : (
        <ul className="tasks__list" ref={listRef} data-dragging={drag ? '' : undefined}>
          {tasks.map((t, i) => (
            <TaskItem
              key={t.id}
              task={t}
              isNow={t.id === nowId}
              dispatch={dispatch}
              handle={tasks.length > 1 ? handleProps(t.id) : undefined}
              dragging={drag?.id === t.id}
              drop={dropLine(i)}
            />
          ))}
        </ul>
      )}
      {tasks.length > 0 && (
        <div className="tasks__footer">
          <span className="label">
            {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'} · {done} done
          </span>
          {done > 0 && (
            <button
              type="button"
              className="link"
              onClick={(e) => {
                // The button goes once nothing is done; keep focus in the list's form instead of <body>.
                e.currentTarget.closest('.tasks')?.querySelector<HTMLElement>('input[aria-label="New task"]')?.focus()
                dispatch({ type: 'clearCompleted' })
              }}
            >
              Clear completed
            </button>
          )}
        </div>
      )}
    </section>
  )
})

/**
 * An inline text field opened from a button: Enter or blur saves, Escape cancels.
 * After Enter or Escape, focus goes back to whichever button carries `trigger`.
 */
function useInlineEdit(commit: (value: string) => void) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const trigger = useRef<HTMLButtonElement>(null)
  // Set once an edit has ended, so the blur fired when the input unmounts can't save a cancelled edit.
  const ended = useRef(false)
  const refocus = useRef(false)

  useEffect(() => {
    if (!editing && refocus.current) {
      refocus.current = false
      trigger.current?.focus()
    }
  }, [editing])

  const finish = (save: boolean, viaKey: boolean) => {
    if (ended.current) return
    ended.current = true
    refocus.current = viaKey
    if (save) commit(value)
    setEditing(false)
  }

  return {
    editing,
    trigger,
    open: (initial: string) => {
      setValue(initial)
      ended.current = false
      setEditing(true)
    },
    inputProps: {
      autoFocus: true,
      value,
      onChange: (e: { target: { value: string } }) => setValue(e.target.value),
      onBlur: () => finish(true, false),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.nativeEvent.isComposing) return // Enter confirms an input method's candidate, not the edit
        if (e.key === 'Enter') {
          e.preventDefault() // focus returns to the row's button; the same Enter must not click it
          finish(true, true)
        }
        if (e.key === 'Escape') finish(false, true)
      },
    },
  }
}

const GRIP = 'M0 0h2v2H0zM4 0h2v2H4zM0 4h2v2H0zM4 4h2v2H4zM0 8h2v2H0zM4 8h2v2H4z'

function TaskItem({
  task,
  isNow,
  dispatch,
  handle,
  dragging,
  drop,
}: {
  task: Task
  isNow: boolean
  dispatch: Dispatch<TaskAction>
  handle: HandleProps | undefined
  dragging: boolean
  drop: 'before' | 'after' | undefined
}) {
  const [notesOpen, setNotesOpen] = useState(false)
  const notesId = `notes-${task.id}`
  const text = useInlineEdit((value) => dispatch({ type: 'edit', id: task.id, text: value }))
  const cue = useInlineEdit((value) => dispatch({ type: 'setCue', id: task.id, cue: value }))
  // A start cue is for open tasks; a done task keeps it (unticking brings it back) but doesn't show it.
  const cueShown = !task.done && !cue.editing
  // The NOW row is a short handle on the task the timer panel shows in full: one line, no cue or squares of its own.
  const cueUnderText = cueShown && !!task.cue && !isNow

  // Deleting moves focus to the next row (or the previous, or the new-task field), not to <body>.
  const remove = (e: MouseEvent<HTMLButtonElement>) => {
    const row = e.currentTarget.closest('li')
    const next =
      (row?.nextElementSibling ?? row?.previousElementSibling)?.querySelector<HTMLElement>('.task__delete') ??
      row?.closest('.tasks')?.querySelector<HTMLElement>('input[aria-label="New task"]')
    next?.focus()
    dispatch({ type: 'remove', id: task.id })
  }

  return (
    <li className="task" data-done={task.done} data-now={isNow} data-dragging={dragging || undefined} data-drop={drop}>
      {handle && (
        <button
          type="button"
          className="task__handle"
          data-handle={task.id}
          aria-label={`Move: ${task.text}`}
          aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
          title="Drag to reorder, or Alt+↑/↓"
          {...handle}
        >
          <svg viewBox="0 0 6 10" width="12" height="20" aria-hidden="true" shapeRendering="crispEdges">
            <path d={GRIP} fill="currentColor" />
          </svg>
        </button>
      )}
      {/* The label is the tap area: 44px wide and the row's full height around the 20px box. */}
      <label className="task__check">
        <input
          type="checkbox"
          className="checkbox"
          checked={task.done}
          aria-label={`Done: ${task.text}`}
          onChange={() => dispatch({ type: 'toggle', id: task.id, at: Date.now() })}
        />
      </label>
      <div className="task__body">
        {text.editing ? (
          <input className="input input--inline" aria-label="Edit task" maxLength={MAX_TASK_LENGTH} {...text.inputProps} />
        ) : (
          <button type="button" ref={text.trigger} className="task__text" title="Edit" onClick={() => text.open(task.text)}>
            <span className="task__label">{task.text}</span>
          </button>
        )}
        {cue.editing && (
          <input
            className="input input--inline"
            aria-label={`I'll start when… (${task.text})`}
            placeholder="I'll start when…"
            maxLength={MAX_CUE_LENGTH}
            {...cue.inputProps}
          />
        )}
        {cueUnderText && (
          <button
            type="button"
            ref={cue.trigger}
            className="task__cue"
            title="Edit start cue"
            aria-label={`When: ${task.cue}. Edit start cue for ${task.text}`}
            onClick={() => cue.open(task.cue ?? '')}
          >
            When: {task.cue}
          </button>
        )}
        <div className="task__meta">
          {isNow && <span className="task__now">Now</span>}
          {!isNow && <Pomodoros done={task.pomodoros} estimate={task.estimate} />}
          {task.done && task.estimate !== null && (
            <span className="task__took">
              took {task.pomodoros} · planned {task.estimate}
            </span>
          )}
          {!task.done && (
            <EstimateSelect
              value={task.estimate}
              onChange={(estimate) => dispatch({ type: 'setEstimate', id: task.id, estimate })}
              label={`Estimate: ${task.text}`}
            />
          )}
          {cueShown && !cueUnderText && (
            <button
              type="button"
              ref={cue.trigger}
              className="link task__when"
              aria-label={task.cue ? `When: ${task.cue}. Edit start cue for ${task.text}` : `When? Start cue for ${task.text}`}
              onClick={() => cue.open(task.cue ?? '')}
            >
              When?
            </button>
          )}
          {task.notes.length > 0 && (
            <button
              type="button"
              className="link task__notes-toggle"
              aria-expanded={notesOpen}
              aria-controls={notesId}
              onClick={() => setNotesOpen((o) => !o)}
            >
              Notes ({task.notes.length})
            </button>
          )}
        </div>
      </div>
      <button type="button" className="task__delete" aria-label={`Delete: ${task.text}`} onClick={remove}>
        <svg viewBox="0 0 8 8" width="16" height="16" aria-hidden="true" shapeRendering="crispEdges">
          <path
            d="M1 1h1v1H1zM2 2h1v1H2zM3 3h2v2H3zM5 2h1v1H5zM6 1h1v1H6zM2 5h1v1H2zM1 6h1v1H1zM5 5h1v1H5zM6 6h1v1H6z"
            fill="currentColor"
          />
        </svg>
      </button>
      {/* Its own line in the row, so the row's controls stay beside the task text, not halfway down the notes. */}
      {notesOpen && task.notes.length > 0 && (
        <ol id={notesId} className="notes" aria-label={`Notes: ${task.text}`}>
          {task.notes.slice().reverse().map((n) => (
            <NoteItem key={n.id} note={n} onDelete={() => dispatch({ type: 'removeNote', id: task.id, noteId: n.id })} />
          ))}
        </ol>
      )}
    </li>
  )
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

/** When a note was written: the time, plus the date when it isn't today. */
function noteTime(at: number): string {
  const d = new Date(at)
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return sameDay(d, new Date()) ? time : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`
}

function NoteItem({ note, onDelete }: { note: Note; onDelete: () => void }) {
  const when = noteTime(note.at)
  // Deleting moves focus to the next note's Delete (or the previous, or the task's text), not to <body>.
  const remove = (e: MouseEvent<HTMLButtonElement>) => {
    const item = e.currentTarget.closest('li')
    const next =
      (item?.nextElementSibling ?? item?.previousElementSibling)?.querySelector<HTMLElement>('.note__delete') ??
      item?.closest('.task')?.querySelector<HTMLElement>('.task__text')
    next?.focus()
    onDelete()
  }
  return (
    <li className="note">
      <time className="note__time label" dateTime={new Date(note.at).toISOString()}>
        {when}
      </time>
      <p className="note__text">{note.text}</p>
      <button type="button" className="link note__delete" aria-label={`Delete note from ${when}`} onClick={remove}>
        Delete
      </button>
    </li>
  )
}
