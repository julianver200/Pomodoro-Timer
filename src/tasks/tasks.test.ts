import {
  MAX_CUE_LENGTH,
  MAX_NOTES,
  MAX_NOTE_LENGTH,
  MAX_TASK_LENGTH,
  estimateStats,
  notesRemovedBy,
  removedBy,
  sanitizeTasks,
  tasksReducer,
  type Note,
  type Task,
  type TaskAction,
} from './tasks'

const add = (list: Task[], text: string) => tasksReducer(list, { type: 'add', text })
const task = (id: string, text: string, done = false): Task => ({
  id,
  text,
  done,
  pomodoros: 0,
  estimate: null,
  lastCreditAt: null,
  notes: [],
  doneAt: null,
  cue: null,
})

test('adds trimmed tasks and ignores empty ones', () => {
  let list = add([], '  Write notes  ')
  expect(list).toHaveLength(1)
  expect(list[0]).toMatchObject({ text: 'Write notes', done: false })
  expect(add(list, '   ')).toBe(list)
  list = add(list, 'x'.repeat(150))
  expect(list[1].text).toHaveLength(MAX_TASK_LENGTH)
})

test('toggle, edit, remove and clear completed (bug 4: counts stay right)', () => {
  let list = add(add(add([], 'a'), 'b'), 'c')
  const [a, b, c] = list
  list = tasksReducer(list, { type: 'toggle', id: a.id, at: 1 })
  list = tasksReducer(list, { type: 'toggle', id: c.id, at: 1 })
  expect(list.filter((t) => t.done)).toHaveLength(2)
  list = tasksReducer(list, { type: 'remove', id: c.id })
  expect(list.filter((t) => t.done)).toHaveLength(1)
  list = tasksReducer(list, { type: 'edit', id: b.id, text: ' B2 ' })
  expect(list.find((t) => t.id === b.id)?.text).toBe('B2')
  expect(tasksReducer(list, { type: 'edit', id: b.id, text: '  ' })).toBe(list)
  list = tasksReducer(list, { type: 'clearCompleted' })
  expect(list.map((t) => t.text)).toEqual(['B2'])
})

test('sanitizeTasks keeps only well-formed tasks', () => {
  expect(sanitizeTasks('nope')).toEqual([])
  expect(sanitizeTasks([{ id: '1', text: 'ok', done: true }, { id: 2 }, null, { id: '3', text: '', done: false }])).toEqual([
    { id: '1', text: 'ok', done: true, pomodoros: 0, estimate: null, lastCreditAt: null, notes: [], doneAt: null, cue: null },
  ])
})

test('replace keeps the same list object when nothing changed (no save ping-pong between tabs)', () => {
  const list = [task('a', 'x')]
  expect(tasksReducer(list, { type: 'replace', tasks: [task('a', 'x')] })).toBe(list)
  const other = [task('b', 'y', true)]
  expect(tasksReducer(list, { type: 'replace', tasks: other })).toBe(other)
})

test('new tasks start with no pomodoros and an optional estimate', () => {
  expect(add([], 'a')[0]).toMatchObject({ pomodoros: 0, estimate: null, lastCreditAt: null })
  expect(tasksReducer([], { type: 'add', text: 'b', estimate: 3 })[0].estimate).toBe(3)
  expect(tasksReducer([], { type: 'add', text: 'c', estimate: 99 })[0].estimate).toBe(8)
})

test('credit adds one pomodoro per finished session, once per session end time', () => {
  let list = [task('a', 'x')]
  list = tasksReducer(list, { type: 'credit', id: 'a', at: 1000 })
  expect(list[0]).toMatchObject({ pomodoros: 1, lastCreditAt: 1000 })
  expect(tasksReducer(list, { type: 'credit', id: 'a', at: 1000 })).toBe(list)
  list = tasksReducer(list, { type: 'credit', id: 'a', at: 2000 })
  expect(list[0].pomodoros).toBe(2)
})

test('setEstimate sets 1–8 or none and keeps the count', () => {
  let list = tasksReducer([task('a', 'x')], { type: 'credit', id: 'a', at: 1 })
  list = tasksReducer(list, { type: 'setEstimate', id: 'a', estimate: 3 })
  expect(list[0]).toMatchObject({ estimate: 3, pomodoros: 1 })
  list = tasksReducer(list, { type: 'setEstimate', id: 'a', estimate: null })
  expect(list[0]).toMatchObject({ estimate: null, pomodoros: 1 })
  expect(tasksReducer(list, { type: 'setEstimate', id: 'a', estimate: 0 })[0].estimate).toBe(1)
})

test('move puts a task at a new index, clamped to the list', () => {
  const list = [task('a', 'A'), task('b', 'B'), task('c', 'C')]
  const ids = (l: Task[]) => l.map((t) => t.id).join('')
  expect(ids(tasksReducer(list, { type: 'move', id: 'c', to: 0 }))).toBe('cab')
  expect(ids(tasksReducer(list, { type: 'move', id: 'a', to: 2 }))).toBe('bca')
  expect(ids(tasksReducer(list, { type: 'move', id: 'a', to: 99 }))).toBe('bca')
  expect(tasksReducer(list, { type: 'move', id: 'b', to: 1 })).toBe(list)
  expect(tasksReducer(list, { type: 'move', id: 'a', to: -1 })).toBe(list)
  expect(tasksReducer(list, { type: 'move', id: 'zz', to: 0 })).toBe(list)
})

test('sanitizeTasks keeps valid pomodoro fields and repairs bad ones', () => {
  expect(
    sanitizeTasks([
      { id: '1', text: 'a', done: false, pomodoros: 4, estimate: 3, lastCreditAt: 5 },
      { id: '2', text: 'b', done: false, pomodoros: -2, estimate: 12, lastCreditAt: 'x' },
    ]),
  ).toEqual([
    { id: '1', text: 'a', done: false, pomodoros: 4, estimate: 3, lastCreditAt: 5, notes: [], doneAt: null, cue: null },
    { id: '2', text: 'b', done: false, pomodoros: 0, estimate: 8, lastCreditAt: null, notes: [], doneAt: null, cue: null },
  ])
})

test('undo: removed tasks go back where they were, around tasks added since', () => {
  const mk = (id: string, done = false) => task(id, id, done)
  const list = [mk('a'), mk('b', true), mk('c'), mk('d', true)]
  const clear: TaskAction = { type: 'clearCompleted' }
  const removed = removedBy(list, clear)
  expect(removed.map((r) => [r.task.id, r.index])).toEqual([['b', 1], ['d', 3]])

  const added = [...tasksReducer(list, clear), mk('e')]
  const back = tasksReducer(added, { type: 'restore', items: removed })
  expect(back.map((t) => t.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
  // Undoing twice (or after another tab restored them) adds nothing.
  expect(tasksReducer(back, { type: 'restore', items: removed })).toBe(back)

  expect(removedBy(list, { type: 'remove', id: 'c' })).toEqual([{ task: list[2], index: 2 }])
  expect(removedBy(list, { type: 'toggle', id: 'a', at: 1 })).toEqual([])
})

test('checking a task off records when; unchecking clears it', () => {
  let list = tasksReducer([task('a', 'x')], { type: 'toggle', id: 'a', at: 5000 })
  expect(list[0]).toMatchObject({ done: true, doneAt: 5000 })
  list = tasksReducer(list, { type: 'toggle', id: 'a', at: 6000 })
  expect(list[0]).toMatchObject({ done: false, doneAt: null })
  list = tasksReducer(list, { type: 'toggle', id: 'a', at: 7000 })
  expect(list[0].doneAt).toBe(7000)
})

const note = (id: string, text = id, at = 1): Note => ({ id, at, text })

test('addNote appends a trimmed note to the task, oldest first', () => {
  let list = [task('a', 'x'), task('b', 'y')]
  list = tasksReducer(list, { type: 'addNote', id: 'a', note: note('n1', '  first  ') })
  list = tasksReducer(list, { type: 'addNote', id: 'a', note: note('n2', 'second') })
  expect(list[0].notes.map((n) => n.text)).toEqual(['first', 'second'])
  expect(list[1].notes).toEqual([])
})

test('addNote ignores blank text, unknown tasks and a note it already has', () => {
  const list = tasksReducer([task('a', 'x')], { type: 'addNote', id: 'a', note: note('n1') })
  expect(tasksReducer(list, { type: 'addNote', id: 'a', note: note('n2', '   ') })).toBe(list)
  expect(tasksReducer(list, { type: 'addNote', id: 'zz', note: note('n3') })).toBe(list)
  expect(tasksReducer(list, { type: 'addNote', id: 'a', note: note('n1', 'again') })).toBe(list)
})

test('addNote clips long text and keeps only the newest notes past the cap', () => {
  let list = [task('a', 'x')]
  list = tasksReducer(list, { type: 'addNote', id: 'a', note: note('long', 'y'.repeat(900)) })
  expect(list[0].notes[0].text).toHaveLength(MAX_NOTE_LENGTH)
  for (let i = 0; i < MAX_NOTES; i++) list = tasksReducer(list, { type: 'addNote', id: 'a', note: note(`n${i}`) })
  expect(list[0].notes).toHaveLength(MAX_NOTES)
  expect(list[0].notes[0].id).toBe('n0')
  expect(list[0].notes.at(-1)?.id).toBe(`n${MAX_NOTES - 1}`)
})

test('removeNote deletes one note; restoreNote puts it back where it was', () => {
  let list = [task('a', 'x')]
  for (const id of ['n1', 'n2', 'n3']) list = tasksReducer(list, { type: 'addNote', id: 'a', note: note(id) })
  const action: TaskAction = { type: 'removeNote', id: 'a', noteId: 'n2' }
  const removed = notesRemovedBy(list, action)
  expect(removed).toEqual({ id: 'a', note: list[0].notes[1], index: 1 })
  list = tasksReducer(list, action)
  expect(list[0].notes.map((n) => n.id)).toEqual(['n1', 'n3'])
  list = tasksReducer(list, { type: 'restoreNote', ...removed! })
  expect(list[0].notes.map((n) => n.id)).toEqual(['n1', 'n2', 'n3'])
  // Restoring again (or a missing task) changes nothing.
  expect(tasksReducer(list, { type: 'restoreNote', ...removed! })).toBe(list)
  expect(tasksReducer(list, { type: 'restoreNote', ...removed!, id: 'zz' })).toBe(list)
  expect(notesRemovedBy(list, { type: 'removeNote', id: 'a', noteId: 'nope' })).toBeNull()
  expect(notesRemovedBy(list, { type: 'remove', id: 'a' })).toBeNull()
})

test('sanitizeTasks: v2.1 tasks gain empty notes and no check-off time', () => {
  expect(sanitizeTasks([{ id: '1', text: 'a', done: true, pomodoros: 2, estimate: 3, lastCreditAt: 9 }])).toEqual([
    { id: '1', text: 'a', done: true, pomodoros: 2, estimate: 3, lastCreditAt: 9, notes: [], doneAt: null, cue: null },
  ])
})

test('sanitizeTasks repairs bad notes and check-off times without dropping the task', () => {
  const many = Array.from({ length: MAX_NOTES + 5 }, (_, i) => note(`n${i}`))
  const [a, b, c] = sanitizeTasks([
    {
      id: '1',
      text: 'a',
      done: true,
      doneAt: 1234,
      notes: [note('ok', ' kept '), { id: 2, at: 1, text: 'x' }, { id: 'z', at: 'x', text: 'x' }, { id: 'b', at: 1, text: '  ' }, null],
    },
    { id: '2', text: 'b', done: false, doneAt: 99, notes: 'nope' },
    { id: '3', text: 'c', done: true, doneAt: 'x', notes: [...many, note('long', 'q'.repeat(900))] },
  ])
  expect(a.notes).toEqual([{ id: 'ok', at: 1, text: 'kept' }])
  expect(a.doneAt).toBe(1234)
  expect(b).toMatchObject({ notes: [], doneAt: null, cue: null })
  expect(c.doneAt).toBeNull()
  expect(c.notes).toHaveLength(MAX_NOTES)
  expect(c.notes.at(-1)?.text).toHaveLength(MAX_NOTE_LENGTH)
  expect(c.notes[0].id).toBe('n6')
})

test('estimateStats counts tasks with an estimate checked off on the given day, and those within it (AC-8)', () => {
  const day = (h: number, d = 10) => new Date(2026, 11, d, h).getTime()
  const t = (id: string, pomodoros: number, estimate: number | null, doneAt: number | null, done = doneAt !== null): Task => ({
    ...task(id, id, done),
    pomodoros,
    estimate,
    doneAt,
  })
  const list = [
    t('under', 1, 2, day(9)),
    t('exact', 2, 2, day(10)),
    t('over', 3, 2, day(11)),
    t('no-estimate', 3, null, day(11)),
    t('yesterday', 1, 2, day(11, 9)),
    t('open', 0, 2, null),
    t('done-before-v2.2', 1, 2, null, true),
  ]
  expect(estimateStats(list, '2026-12-10')).toEqual({ within: 2, finished: 3 })
  expect(estimateStats([], '2026-12-10')).toEqual({ within: 0, finished: 0 })
})

test('sanitizeTasks drops notes with impossible times or repeated ids (review fixes)', () => {
  const [t] = sanitizeTasks([
    { id: '1', text: 'a', done: false, notes: [note('far', 'x', 1e20), note('dup', 'first'), note('dup', 'second'), note('ok')] },
  ])
  expect(t.notes.map((n) => n.id)).toEqual(['dup', 'ok'])
  expect(t.notes[0].text).toBe('first')
})

test('restoreNote keeps to the 50-note cap', () => {
  let list = [task('a', 'x')]
  for (let i = 0; i < MAX_NOTES; i++) list = tasksReducer(list, { type: 'addNote', id: 'a', note: note(`n${i}`) })
  list = tasksReducer(list, { type: 'restoreNote', id: 'a', note: note('back'), index: MAX_NOTES })
  expect(list[0].notes).toHaveLength(MAX_NOTES)
  expect(list[0].notes.at(-1)?.id).toBe('back')
})

test('setCue saves a trimmed start cue, clips it to 80 characters, and blank clears it', () => {
  let list = tasksReducer([task('a', 'x'), task('b', 'y')], { type: 'setCue', id: 'a', cue: '  after lunch, at the library desk  ' })
  expect(list[0].cue).toBe('after lunch, at the library desk')
  expect(list[1].cue).toBeNull()
  list = tasksReducer(list, { type: 'setCue', id: 'a', cue: 'z'.repeat(200) })
  expect(list[0].cue).toHaveLength(MAX_CUE_LENGTH)
  list = tasksReducer(list, { type: 'setCue', id: 'a', cue: '   ' })
  expect(list[0].cue).toBeNull()
  list = tasksReducer(list, { type: 'setCue', id: 'a', cue: 'later' })
  list = tasksReducer(list, { type: 'setCue', id: 'a', cue: null })
  expect(list[0].cue).toBeNull()
})

test('setCue on an unknown task, or with the same cue, keeps the list', () => {
  const list = tasksReducer([task('a', 'x')], { type: 'setCue', id: 'a', cue: 'after lunch' })
  expect(tasksReducer(list, { type: 'setCue', id: 'nope', cue: 'x' })).toBe(list)
  expect(tasksReducer(list, { type: 'setCue', id: 'a', cue: ' after lunch ' })).toBe(list)
})

test('a new task has no cue', () => {
  expect(add([], 'a')[0].cue).toBeNull()
})

test('sanitizeTasks: v2.2 tasks gain no cue; bad cues fall back without dropping the task', () => {
  const [a, b, c, d] = sanitizeTasks([
    { id: '1', text: 'a', done: false, notes: [], doneAt: null, cue: null },
    { id: '2', text: 'b', done: false, cue: 42 },
    { id: '3', text: 'c', done: false, cue: '   ' },
    { id: '4', text: 'd', done: false, cue: '  ' + 'w'.repeat(120) },
  ])
  expect([a.cue, b.cue, c.cue]).toEqual([null, null, null])
  expect(d.cue).toBe('w'.repeat(MAX_CUE_LENGTH))
  expect(sanitizeTasks([{ id: '6', text: 'f', done: false, cue: 'v'.repeat(79) + '   tail' }])[0].cue).toBe('v'.repeat(79))
  expect(sanitizeTasks([{ id: '5', text: 'e', done: false, cue: 'after lunch' }])[0].cue).toBe('after lunch')
})
