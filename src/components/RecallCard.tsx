import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { MAX_NOTE_LENGTH } from '../tasks/tasks'

/** Show the character count once the text gets this close to the cap. */
const COUNT_FROM = MAX_NOTE_LENGTH - 50

interface Props {
  /** The task the note will be saved to, or null if it was deleted while the card was open. */
  taskText: string | null
  onSave: (text: string) => void
  onClose: () => void
}

/** After a focus session: write down what was learned, from memory. Saved as a note on the task. */
export function RecallCard({ taskText, onSave, onClose }: Props) {
  const [text, setText] = useState('')
  const card = useRef<HTMLElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const close = useRef<HTMLButtonElement>(null)

  // Take focus only from where it rests (nowhere, the timer controls, the focus view's heading),
  // never from someone typing elsewhere.
  useLayoutEffect(() => {
    const active = document.activeElement
    if (!active || active === document.body || active.closest('.timer, .focusbar__title')) box.current?.focus()
  }, [])
  // The task was deleted while open: Save is gone, so keep focus in the card on Close.
  const deleted = taskText === null
  useLayoutEffect(() => {
    if (deleted && card.current?.contains(document.activeElement)) close.current?.focus()
  }, [deleted])

  // The card unmounts on Save or Close: hand focus back to the timer rather than to <body>.
  const leave = (then: () => void) => {
    if (card.current?.contains(document.activeElement)) document.querySelector<HTMLElement>('.timer .btn--primary')?.focus()
    then()
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    leave(() => (text.trim() ? onSave(text) : onClose()))
  }

  return (
    <section
      ref={card}
      className="recall"
      aria-labelledby="recall-h"
      // Escape anywhere in the card (the text box or its buttons) closes it and hands focus back to the timer.
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          leave(onClose)
        }
      }}
    >
      <h2 id="recall-h" className="heading">
        What did you just learn?
      </h2>
      {deleted ? (
        <>
          <p className="recall__hint">Task was deleted.</p>
          <div className="recall__actions">
            <button ref={close} type="button" className="btn" onClick={() => leave(onClose)}>
              Close
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={submit}>
          <p id="recall-hint" className="recall__hint">
            Close your notes and write it from memory. Saved to <span className="recall__task">{taskText}</span>.
          </p>
          <textarea
            ref={box}
            className="input recall__box"
            aria-labelledby="recall-h"
            aria-describedby="recall-hint"
            rows={3}
            maxLength={MAX_NOTE_LENGTH}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="recall__actions">
            {text.length >= COUNT_FROM && (
              <span className="recall__count label">
                {text.length} / {MAX_NOTE_LENGTH}
              </span>
            )}
            {/* The timer has its own Skip; this one's name says what it skips. */}
            <button type="button" className="btn" aria-label="Skip note" onClick={() => leave(onClose)}>
              Skip
            </button>
            <button type="submit" className="btn btn--primary">
              Save
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
