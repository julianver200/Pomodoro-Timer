import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { FocusView } from './components/FocusView'
import { ModeTabs } from './components/ModeTabs'
import { SettingsDialog } from './components/SettingsDialog'
import { TaskList } from './components/TaskList'
import { TimerPanel } from './components/TimerPanel'
import { RecallCard } from './components/RecallCard'
import { Today } from './components/Today'
import { notify, playChime, primeAudio } from './lib/alerts'
import { STORAGE_KEY, loadState, saveState } from './lib/storage'
import { useClicks } from './lib/useClicks'
import { useShortcuts } from './lib/useShortcuts'
import { useTick } from './lib/useTick'
import type { Settings } from './settings/settings'
import { estimateStats, notesRemovedBy, removedBy, tasksReducer, type TaskAction } from './tasks/tasks'
import { MODES, MODE_LABEL, cycleCaption, formatTime, type Mode, type TimerState } from './timer/engine'
import { useTimer, type Ended } from './timer/useTimer'
import { useTheme } from './theme/theme'
import { faceFor } from './brand/tomato'
import { TomatoLogo } from './components/TomatoLogo'
import { UndoToast, type UndoOffer } from './components/UndoToast'
import type { ThemeId } from './settings/settings'

// Service worker and its update prompt: production builds only, loaded after first paint.
const UpdatePrompt = import.meta.env.PROD && 'serviceWorker' in navigator ? lazy(() => import('./components/UpdatePrompt')) : null

// 9×9 pixel icons for the top bar's buttons on phones, where their labels give way (the labels stay the accessible names).
const ICON_FOCUS = 'M0 0h3v1H0zM0 1h1v2H0zM6 0h3v1H6zM8 1h1v2H8zM0 6h1v2H0zM0 8h3v1H0zM8 6h1v2H8zM6 8h3v1H6zM3 3h3v3H3z'
const ICON_SETTINGS = 'M0 1h9v1H0zM5 0h2v3H5zM0 4h9v1H0zM1 3h2v3H1zM0 7h9v1H0zM4 6h2v3H4z'

function PixelIcon({ d }: { d: string }) {
  return (
    <svg className="btn__icon" viewBox="0 0 9 9" width="18" height="18" aria-hidden="true" shapeRendering="crispEdges">
      <path d={d} fill="currentColor" />
    </svg>
  )
}

const NEXT_MESSAGE: Record<Mode, string> = {
  focus: 'Focus session done. Time for a break.',
  shortBreak: 'Break over. Back to focus.',
  longBreak: 'Long break over. Back to focus.',
}

export default function App() {
  const [initial] = useState(() => loadState(Date.now()))
  const [settings, setSettings] = useState<Settings>(initial.settings)
  const [tasks, dispatchTask] = useReducer(tasksReducer, initial.tasks)
  // `n` re-keys the live region's text so the same message is announced again.
  const [announcement, setAnnouncement] = useState({ n: 0, text: '' })
  const [settingsOpen, setSettingsOpen] = useState(false)
  // A theme picked in the open Settings dialog shows at once; Cancel drops it, Save keeps it.
  const [previewTheme, setPreviewTheme] = useState<ThemeId | null>(null)

  const announce = useCallback((text: string) => setAnnouncement((a) => ({ n: a.n + 1, text })), [])

  // The task a focus session just credited, set by onEnded; onComplete (which follows it only for a live
  // completion, never for one caught up on load) opens the recall card for it.
  const creditedRef = useRef<{ id: string; at: number } | null>(null)
  const recallCount = useRef(0)
  const [recall, setRecall] = useState<{ n: number; taskId: string; at: number } | null>(null)

  // The day the daily goal was last announced. In memory only: Reset today doesn't clear it, so a day announces once.
  const goalAnnouncedDay = useRef<string | null>(null)

  const onComplete = useCallback(
    (finished: Mode, after: TimerState) => {
      if (settings.sound) playChime(settings.chime, settings.volume)
      if (settings.notifications) notify(`${MODE_LABEL[finished]} complete`, NEXT_MESSAGE[finished])
      const { focus, day } = after.counts
      const goalReached =
        finished === 'focus' && settings.dailyGoal > 0 && focus === settings.dailyGoal && goalAnnouncedDay.current !== day
      if (goalReached) goalAnnouncedDay.current = day
      announce(goalReached ? `${NEXT_MESSAGE[finished]} Daily goal reached.` : NEXT_MESSAGE[finished])
      const credited = creditedRef.current
      // A new card replaces an open one (and its draft); a session with no task leaves an open card alone.
      if (finished === 'focus' && settings.recall && credited) setRecall({ n: ++recallCount.current, taskId: credited.id, at: credited.at })
    },
    [settings.sound, settings.chime, settings.volume, settings.notifications, settings.dailyGoal, settings.recall, announce],
  )

  // Latest tasks for the credit callback; set before the timer's effects run.
  const tasksRef = useRef(tasks)
  useLayoutEffect(() => {
    tasksRef.current = tasks
  }, [tasks])

  // A finished focus session counts for the task that is NOW when it ends (live, caught up or restored).
  const onEnded = useCallback(({ mode, at }: Ended) => {
    const now = tasksRef.current.find((t) => !t.done)
    creditedRef.current = mode === 'focus' && now ? { id: now.id, at } : null
    if (mode === 'focus' && now) dispatchTask({ type: 'credit', id: now.id, at })
  }, [])

  const timer = useTimer(initial.timer, settings, onComplete, onEnded)
  const { state } = timer
  const face = faceFor(state.mode, state.status)
  useTheme(previewTheme ?? settings.theme, face)
  useTick(
    settings.sound && settings.tick && state.status === 'running' && state.mode === 'focus',
    timer.remainingMs,
    settings.volume,
  )
  const nowTask = tasks.find((t) => !t.done)
  const estimates = useMemo(() => estimateStats(tasks, state.counts.day), [tasks, state.counts.day])

  // Undo for the last delete, clear or reset. Only the latest is kept.
  const [undo, setUndo] = useState<UndoOffer | null>(null)
  const undoCount = useRef(0)
  const dropUndo = useCallback(() => setUndo(null), [])
  const offerUndo = useCallback(
    (text: string, run: () => void, focusAfter: () => HTMLElement | null) => {
      const n = ++undoCount.current
      setUndo({ n, text, undo: run, focusAfter })
      announce(`${text} Undo is available.`)
      return n
    },
    [announce],
  )

  // Task actions from the list, with Undo for the ones that remove tasks.
  const dispatchFromList = useCallback(
    (action: TaskAction) => {
      const removedNote = notesRemovedBy(tasksRef.current, action)
      const removed = removedBy(tasksRef.current, action)
      dispatchTask(action)
      if (removedNote) {
        offerUndo(
          'Note deleted.',
          () => {
            dispatchTask({ type: 'restoreNote', ...removedNote })
            announce('Restored.')
          },
          // The task's Notes toggle, or, if that was its last note (the toggle is gone), the new-task field.
          () =>
            document.querySelector<HTMLElement>(`[aria-controls="notes-${CSS.escape(removedNote.id)}"]`) ??
            document.querySelector<HTMLElement>('.tasks input[aria-label="New task"]'),
        )
        return
      }
      if (removed.length === 0) return
      offerUndo(
        action.type === 'clearCompleted' ? `Cleared ${removed.length} completed.` : 'Task deleted.',
        () => {
          dispatchTask({ type: 'restore', items: removed })
          announce('Restored.')
        },
        () => document.querySelector<HTMLElement>('.tasks input[aria-label="New task"]'),
      )
    },
    [offerUndo, announce],
  )

  // Reset today and a mid-session mode switch, with Undo only while the timer is still as the action left it.
  const { reset: timerReset, undo: timerUndo, switchMode: timerSwitch } = timer
  const timerOffer = useRef<{ n: number; after: TimerState } | null>(null)
  const resetToday = useCallback(() => {
    const { before, after } = timerReset()
    if (after === before) return // already reset: keep any Undo that still restores something
    const n = offerUndo(
      'Today reset.',
      () => {
        timerUndo(before)
        announce('Today restored.')
      },
      () => document.querySelector<HTMLElement>('.today__reset'),
    )
    timerOffer.current = { n, after }
  }, [timerReset, timerUndo, offerUndo, announce])
  // Switching modes restarts the clock, so a session already under way is offered back.
  const switchMode = useCallback(
    (mode: Mode) => {
      const { before, after } = timerSwitch(mode)
      if (after === before || before.status === 'idle') return
      const n = offerUndo(
        `${MODE_LABEL[before.mode]} session discarded.`,
        () => {
          timerUndo(before)
          announce(`${MODE_LABEL[before.mode]} session restored.`)
        },
        // The active mode tab, or in the focus view (tabs hidden) the timer's primary button.
        () =>
          document.querySelector<HTMLElement>('.app:not(.app--focus) [aria-label="Session type"] .mode[aria-pressed="true"]') ??
          document.querySelector<HTMLElement>('.timer__actions .btn--primary'),
      )
      timerOffer.current = { n, after }
    },
    [timerSwitch, timerUndo, offerUndo, announce],
  )
  useEffect(() => {
    const offer = timerOffer.current
    if (!offer || offer.after === state) return
    timerOffer.current = null
    setUndo((u) => (u?.n === offer.n ? null : u))
  }, [state])

  useEffect(() => {
    saveState({ settings, tasks, timer: state })
  }, [settings, tasks, state])

  // Any click or key unlocks audio, so the chime also plays for a session restored after a reload.
  // With no interaction at all since the page loaded, the browser's autoplay policy still blocks it.
  useEffect(() => {
    document.addEventListener('pointerdown', primeAudio)
    document.addEventListener('keydown', primeAudio)
    return () => {
      document.removeEventListener('pointerdown', primeAudio)
      document.removeEventListener('keydown', primeAudio)
    }
  }, [])

  // Another tab saved: take its tasks and settings so neither tab overwrites the other's edits.
  // The timer stays per tab.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || e.newValue === null) return // a cleared key must not wipe this tab
      const next = loadState(Date.now())
      dispatchTask({ type: 'replace', tasks: next.tasks })
      setSettings((prev) => (JSON.stringify(prev) === JSON.stringify(next.settings) ? prev : next.settings))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const { extend: timerExtend } = timer
  const extend = useCallback(() => {
    const left = timerExtend()
    if (left !== null) announce(`Added 5 minutes. ${formatTime(left)} left.`)
  }, [timerExtend, announce])

  const { toggle: timerToggle } = timer
  const toggle = useCallback(() => {
    primeAudio() // inside the user gesture, so the end-of-session chime may play
    timerToggle()
  }, [timerToggle])

  // Focus view: a layout mode of this same screen, so there is still one timer and one NOW checkbox.
  const [focusView, setFocusView] = useState(false)
  const focusTrigger = useRef<HTMLButtonElement>(null)
  const wasFocusView = useRef(false)
  useEffect(() => {
    if (wasFocusView.current && !focusView) focusTrigger.current?.focus()
    wasFocusView.current = focusView
  }, [focusView])
  const exitFocusView = useCallback(() => {
    setFocusView(false)
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  }, [])

  const closeRecall = useCallback(() => setRecall(null), [])
  const saveRecall = useCallback(
    (text: string) => {
      if (!recall) return
      dispatchTask({ type: 'addNote', id: recall.taskId, note: { id: crypto.randomUUID(), at: recall.at, text } })
      setRecall(null)
      announce('Note saved')
    },
    [recall, announce],
  )
  const recallTask = recall ? tasks.find((t) => t.id === recall.taskId) : undefined

  const click = useClicks(settings.sound && settings.clicks, settings.volume)

  useShortcuts({
    toggle: () => {
      click()
      toggle()
    },
    skip: () => {
      click()
      timer.skip()
    },
    mode: (i) => {
      click()
      switchMode(MODES[i])
    },
    extend: () => {
      click()
      extend()
    },
    focusView: () => {
      click()
      if (focusView) exitFocusView()
      else setFocusView(true)
    },
    // An open recall card closes first; the next Escape leaves the focus view.
    escape: () => (recall ? closeRecall() : focusView && exitFocusView()),
  })

  return (
    <div className={`app${focusView ? ' app--focus' : ''}`} data-mode={state.mode}>
      <header className="topbar" inert={focusView}>
        <div className="brand">
          <TomatoLogo face={face} />
          <h1 className="wordmark">Tomato</h1>
        </div>
        <div className="topbar__actions">
          <button
            ref={focusTrigger}
            type="button"
            className="btn btn--sm btn--tertiary"
            aria-keyshortcuts="F"
            onClick={() => setFocusView(true)}
          >
            <PixelIcon d={ICON_FOCUS} />
            <span className="btn__label">Focus view</span>
          </button>
          <button type="button" className="btn btn--sm btn--tertiary" onClick={() => setSettingsOpen(true)}>
            <PixelIcon d={ICON_SETTINGS} />
            <span className="btn__label">Settings</span>
          </button>
        </div>
      </header>

      <main className="layout">
        <section className="timer-area" aria-label="Timer">
          {focusView && <FocusView onExit={exitFocusView} face={face} />}
          <ModeTabs mode={state.mode} onSelect={switchMode} inert={focusView} />
          <TimerPanel
            mode={state.mode}
            status={state.status}
            remainingMs={timer.remainingMs}
            totalMs={state.totalMs}
            nowTask={nowTask}
            onToggle={toggle}
            onSkip={timer.skip}
            onExtend={extend}
            onFinishNow={(id) => dispatchTask({ type: 'toggle', id, at: Date.now() })}
          />
          <Today
            counts={state.counts}
            caption={cycleCaption(state.mode, state.cycle, settings.longBreakInterval)}
            onReset={resetToday}
            goal={settings.dailyGoal}
            within={estimates.within}
            finished={estimates.finished}
            inert={focusView}
          />
          {recall && (
            <RecallCard key={recall.n} taskText={recallTask?.text ?? null} onSave={saveRecall} onClose={closeRecall} />
          )}
        </section>

        <aside className="side" inert={focusView}>
          <TaskList tasks={tasks} nowId={nowTask?.id} dispatch={dispatchFromList} announce={announce} />
        </aside>
      </main>

      <footer className="footer" inert={focusView}>
        <p className="footer__keys">
          <span>
            <kbd>Space</kbd> start/pause
          </span>
          <span>
            <kbd>S</kbd> skip
          </span>
          <span>
            <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> modes
          </span>
          <span>
            <kbd>E</kbd> +5 min
          </span>
          <span>
            <kbd>F</kbd> focus view
          </span>
        </p>
        <a href="https://github.com/julianver200/Pomodoro-Timer">Source on GitHub</a>
      </footer>

      <div className="sr-only" role="status" aria-live="polite">
        <span key={announcement.n}>{announcement.text}</span>
      </div>

      {undo && <UndoToast key={undo.n} offer={undo} onDone={dropUndo} />}

      {UpdatePrompt && (
        <Suspense fallback={null}>
          <UpdatePrompt />
        </Suspense>
      )}

      <SettingsDialog
        open={settingsOpen}
        settings={settings}
        onSave={(next) => {
          setSettings(next)
          setPreviewTheme(null)
          setSettingsOpen(false)
        }}
        onClose={() => {
          setPreviewTheme(null)
          setSettingsOpen(false)
        }}
        onPreviewTheme={setPreviewTheme}
      />
    </div>
  )
}
