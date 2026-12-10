import { dayKey } from '../timer/engine'

/** Something the student wrote down after a focus session on this task. */
export interface Note {
  id: string
  /** End time of the focus session it was written after. */
  at: number
  text: string
}

export interface Task {
  id: string
  text: string
  done: boolean
  /** Focus sessions finished while this task was NOW. */
  pomodoros: number
  /** Planned pomodoros, 1–8, or null for no estimate. */
  estimate: number | null
  /** End time of the last session credited, so the same session never counts twice (e.g. two tabs). */
  lastCreditAt: number | null
  /** Recall notes, oldest first. */
  notes: Note[]
  /** When the task was checked off; null while open. */
  doneAt: number | null
  /** "I'll start when…": an if-then cue shown on the NOW line, or null. */
  cue: string | null
}

export type TaskAction =
  | { type: 'add'; text: string; estimate?: number | null }
  | { type: 'edit'; id: string; text: string }
  | { type: 'toggle'; id: string; at: number }
  | { type: 'remove'; id: string }
  | { type: 'clearCompleted' }
  | { type: 'credit'; id: string; at: number }
  | { type: 'setEstimate'; id: string; estimate: number | null }
  | { type: 'move'; id: string; to: number }
  /** Blank or null clears the cue. */
  | { type: 'setCue'; id: string; cue: string | null }
  | { type: 'addNote'; id: string; note: Note }
  | { type: 'removeNote'; id: string; noteId: string }
  /** Undo of removeNote. */
  | { type: 'restoreNote'; id: string; note: Note; index: number }
  /** Another tab saved a newer list. */
  | { type: 'replace'; tasks: Task[] }
  /** Undo: puts removed tasks back where they were. Tasks added since stay; ones already back are skipped. */
  | { type: 'restore'; items: Removed[] }

/** A task taken out of the list and the index it had, so Undo can put it back. */
export interface Removed {
  task: Task
  index: number
}

/** What an action would remove from the list (for Undo), in list order. */
export function removedBy(list: Task[], action: TaskAction): Removed[] {
  const gone =
    action.type === 'remove' ? (t: Task) => t.id === action.id : action.type === 'clearCompleted' ? (t: Task) => t.done : null
  if (!gone) return []
  return list.flatMap((task, index) => (gone(task) ? [{ task, index }] : []))
}

/** What a removeNote would take out (for Undo), or null. */
export function notesRemovedBy(list: Task[], action: TaskAction): { id: string; note: Note; index: number } | null {
  if (action.type !== 'removeNote') return null
  const notes = list.find((t) => t.id === action.id)?.notes ?? []
  const index = notes.findIndex((n) => n.id === action.noteId)
  return index < 0 ? null : { id: action.id, note: notes[index], index }
}

export const MAX_TASK_LENGTH = 100
export const MAX_ESTIMATE = 8
export const MAX_NOTE_LENGTH = 500
export const MAX_NOTES = 50
export const MAX_CUE_LENGTH = 80

const clean = (text: string) => text.trim().slice(0, MAX_TASK_LENGTH)
const cleanNote = (text: string) => text.trim().slice(0, MAX_NOTE_LENGTH)
const cleanCue = (v: unknown): string | null => (typeof v === 'string' && v.trim().slice(0, MAX_CUE_LENGTH).trimEnd()) || null

const withNotes = (list: Task[], id: string, notes: (t: Task) => Note[] | null): Task[] => {
  const target = list.find((t) => t.id === id)
  const next = target && notes(target)
  return next ? list.map((t) => (t === target ? { ...t, notes: next } : t)) : list
}

const toEstimate = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(MAX_ESTIMATE, Math.max(1, Math.round(v))) : null

export function tasksReducer(list: Task[], action: TaskAction): Task[] {
  switch (action.type) {
    case 'add': {
      const text = clean(action.text)
      if (!text) return list
      return [
        ...list,
        {
          id: crypto.randomUUID(),
          text,
          done: false,
          pomodoros: 0,
          estimate: toEstimate(action.estimate),
          lastCreditAt: null,
          notes: [],
          doneAt: null,
          cue: null,
        },
      ]
    }
    case 'edit': {
      const text = clean(action.text)
      return text ? list.map((t) => (t.id === action.id ? { ...t, text } : t)) : list
    }
    case 'toggle':
      return list.map((t) => (t.id === action.id ? { ...t, done: !t.done, doneAt: t.done ? null : action.at } : t))
    case 'remove':
      return list.filter((t) => t.id !== action.id)
    case 'clearCompleted':
      return list.filter((t) => !t.done)
    case 'credit': {
      const target = list.find((t) => t.id === action.id)
      if (!target || target.lastCreditAt === action.at) return list
      return list.map((t) => (t === target ? { ...t, pomodoros: t.pomodoros + 1, lastCreditAt: action.at } : t))
    }
    case 'setEstimate':
      return list.map((t) => (t.id === action.id ? { ...t, estimate: toEstimate(action.estimate) } : t))
    case 'setCue': {
      const cue = cleanCue(action.cue)
      const target = list.find((t) => t.id === action.id)
      return target && target.cue !== cue ? list.map((t) => (t === target ? { ...t, cue } : t)) : list
    }
    case 'move': {
      const from = list.findIndex((t) => t.id === action.id)
      const to = Math.min(list.length - 1, action.to)
      if (from < 0 || to < 0 || to === from) return list
      const next = list.slice()
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return next
    }
    case 'addNote': {
      const text = cleanNote(action.note.text)
      if (!text) return list
      return withNotes(list, action.id, (t) =>
        t.notes.some((n) => n.id === action.note.id) ? null : [...t.notes, { ...action.note, text }].slice(-MAX_NOTES),
      )
    }
    case 'removeNote':
      return withNotes(list, action.id, (t) =>
        t.notes.some((n) => n.id === action.noteId) ? t.notes.filter((n) => n.id !== action.noteId) : null,
      )
    case 'restoreNote':
      return withNotes(list, action.id, (t) => {
        if (t.notes.some((n) => n.id === action.note.id)) return null
        const next = t.notes.slice()
        next.splice(Math.min(action.index, next.length), 0, action.note)
        return next.slice(-MAX_NOTES)
      })
    case 'replace':
      return JSON.stringify(action.tasks) === JSON.stringify(list) ? list : action.tasks
    case 'restore': {
      // In ascending index order, so each lands where it was relative to the ones before it.
      const next = list.slice()
      for (const { task, index } of [...action.items].sort((a, b) => a.index - b.index)) {
        if (!next.some((t) => t.id === task.id)) next.splice(Math.min(index, next.length), 0, task)
      }
      return next.length === list.length ? list : next
    }
  }
}

/** Tasks with an estimate checked off on `day` (YYYY-MM-DD), and how many came in at or under it. */
export function estimateStats(list: Task[], day: string): { within: number; finished: number } {
  let within = 0
  let finished = 0
  for (const t of list) {
    if (!t.done || t.estimate === null || t.doneAt === null || dayKey(t.doneAt) !== day) continue
    finished++
    if (t.pomodoros <= t.estimate) within++
  }
  return { within, finished }
}

const count = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : 0)

/** The largest time a Date can hold; past it, formatting a note's time would throw. */
const MAX_DATE_MS = 8.64e15

function sanitizeNotes(raw: unknown): Note[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  return raw
    .flatMap((n) => {
      const ok =
        n &&
        typeof n.id === 'string' &&
        !seen.has(n.id) &&
        typeof n.at === 'number' &&
        Math.abs(n.at) <= MAX_DATE_MS &&
        typeof n.text === 'string' &&
        cleanNote(n.text)
      if (!ok) return []
      seen.add(n.id)
      return [{ id: n.id, at: n.at, text: cleanNote(n.text) }]
    })
    .slice(-MAX_NOTES)
}

/** Validates stored tasks. Tasks saved before v2.1 gain empty pomodoro fields, and before v2.2 empty notes, and before v2.3 no cue. */
export function sanitizeTasks(raw: unknown): Task[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((t) =>
    t && typeof t.id === 'string' && typeof t.text === 'string' && typeof t.done === 'boolean' && clean(t.text)
      ? [
          {
            id: t.id,
            text: clean(t.text),
            done: t.done,
            pomodoros: count(t.pomodoros),
            estimate: toEstimate(t.estimate),
            lastCreditAt: typeof t.lastCreditAt === 'number' ? t.lastCreditAt : null,
            notes: sanitizeNotes(t.notes),
            doneAt: t.done && typeof t.doneAt === 'number' && Number.isFinite(t.doneAt) ? t.doneAt : null,
            cue: cleanCue(t.cue),
          },
        ]
      : [],
  )
}
