# Tomato

A one-screen Pomodoro focus timer with a task list, built with **React, Vite and TypeScript**, in a pixel-art look with four colour themes. Its logo is a pixel tomato whose face follows the timer: a smile when idle, a determined look while you focus, eyes closed on a break. It installs as an app and works offline.

As a session runs, an ordered dither sweeps across the timer card. Your first open task is shown under the countdown as **NOW**, and each focus session you finish is counted against it.

## Features

- **Focus, short break and long break**: 25 / 5 / 15 minutes by default, with a long break after every 4 focus sessions. All four values are configurable, and Settings has one-click presets for the three lengths: Classic (25/5/15), Easy start (10/3/10) and Deep work (50/10/20).
- **A timer that doesn't drift.** The time left is computed from a stored end time, not by counting ticks, so it stays exact in background tabs and after the computer sleeps.
- **Start / Pause / Resume, Skip and mode switching.** Skipping a session doesn't count it. Switching modes stops the timer cleanly.
- **Keep going (+5 min)**: in the middle of a focus session, add 5 minutes instead of being cut off by the break, up to a 120-minute session.
- **Auto-start of the next session** (can be turned off) and optional **desktop notifications**.
- **Sound**: three synthesised 8-bit chimes with a Preview button, a volume control, and an optional quiet tick each second during focus sessions.
- **Countdown in the tab title**, for example `12:34 · Focus`.
- **Today's counts** reset at local midnight. "Reset today" clears them by hand.
- **Daily goal**: set a number of focus sessions to aim for (off by default), and Today counts towards it and says when it's reached.
- **Tasks**: add, edit inline (click the text), tick off, delete, and clear completed. The first open task becomes NOW.
- **Pomodoros per task**: each finished focus session counts for the task that's NOW when it ends. Give a task an estimate (1–8) and its pixel squares show progress against it; sessions over the estimate show as grey squares. A finished task shows how it went ("took 3 · planned 2"), and Today shows how many of the tasks you finished today came in within their estimate.
- **Start cues**: give a task an "I'll start when…" cue (for example "after lunch, at the library desk") with its "When?" link. When the task becomes NOW, the cue shows under it in the timer, and in the focus view.
- **Recall notes**: when a focus session ends, a short card asks "What did you just learn?". What you write from memory is kept as a dated note on the task you were working on, and you can read or delete it from the task. It can be turned off in Settings.
- **Reorder tasks** by dragging the grip (mouse, touch or pen) or with <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd>. Moving a task to the top makes it NOW.
- **Themes**: Cyber Tomato, Retro Handheld, Cozy Night Desk, Light, or System (follows your OS light/dark setting). Every theme meets WCAG AA contrast, and the logo, favicon and browser bar follow the theme.
- **Focus view**: press <kbd>F</kbd> to hide everything except the countdown, the NOW task and the controls. It has its own Full screen button. In full screen, the first <kbd>Esc</kbd> leaves full screen and a second one leaves the focus view.
- **Install and offline**: install it from the browser and it opens in its own window, with or without a connection. When a new version is deployed, a small bar offers to reload, and a running session carries on through the reload.
- **Everything persists in `localStorage`**: settings, tasks, counts and a running session. After a reload the timer continues where it was.
- **Keyboard shortcuts**: <kbd>Space</kbd> start/pause, <kbd>S</kbd> skip, <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> switch mode, <kbd>E</kbd> +5 min, <kbd>F</kbd> focus view, <kbd>Esc</kbd> close the recall card or leave the focus view. They're ignored while you type or while Settings is open.
- **Accessible**: full keyboard use with visible focus, the active mode exposed to screen readers, polite announcements when a session ends, reduced-motion support, and a layout that works from 360 px up.

## Getting started

Requires Node 20 or later.

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type-check and build the static site into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the unit and component tests (Vitest + Testing Library) |
| `npm run lint` | Lint with oxlint |
| `npm run typecheck` | TypeScript project check |

`dist/` is a plain static site with relative paths, so any static host works, at the domain root or in a subfolder (GitHub Pages, Netlify, Vercel and so on). Installing and offline use need HTTPS, or `localhost` when testing. The service worker runs only in the production build, so `npm run dev` never caches anything.

The logo's pixels live in one place, `src/brand/tomato.ts`. `node scripts/make-icons.mjs` (Node 23.6 or later) draws them into `public/favicon.svg` and the app icons in `public/icons/`. Rerun it if you change the art.

## Project structure

```
src/
├── App.tsx                 # Screen layout and wiring
├── brand/tomato.ts         # The Tomato logo: pixel art, faces, SVG
├── components/             # TomatoLogo, ModeTabs, TimerPanel, TaskList, Pomodoros, Today, RecallCard, SettingsDialog, FocusView, UpdatePrompt
├── timer/
│   ├── engine.ts           # Pure timer rules: modes, cycle, completion, day rollover
│   └── useTimer.ts         # Drives the engine with the real clock; tab title
├── tasks/tasks.ts          # Task list reducer: pomodoros, estimates, reorder, notes, start cues
├── settings/settings.ts    # Defaults, validation and length presets
├── theme/theme.ts          # Applies a theme; favicon and browser colour from the live tokens
├── lib/
│   ├── storage.ts          # Versioned, validated localStorage persistence
│   ├── alerts.ts           # Chimes and tick (Web Audio), notifications
│   ├── useReorder.ts       # Drag (Pointer Events) and keyboard reordering
│   ├── useTick.ts          # The optional focus tick
│   └── useShortcuts.ts     # Keyboard shortcuts
└── styles/
    ├── tokens.css          # The four themes, fonts and spacing tokens
    └── app.css             # Component styles
```

The timer rules live in a pure module (`timer/engine.ts`) that takes the current time as an argument. That's what makes them easy to test, including the cases that used to be bugs.

## Cycle rules

- Finishing a focus session counts it. After `N` focus sessions in a row (default 4) the next break is a long one, otherwise a short one.
- Skipping a focus session goes to a short break and counts nothing, so you can't get two long breaks in a row.
- Finishing or skipping a long break starts a new cycle.
- If the tab sleeps past the end of a session, that session counts once, and the next one starts from *now*.
- Changing a duration applies right away when the timer is idle, and from the next session otherwise.
- A finished focus session counts for the task that's NOW at that moment, once, even when two open tabs both see it end. Skipped sessions and breaks never count for a task.
- Each tab runs its own timer. If you pause or restart a session in one tab while another tab is open, both tabs can finish "their" session, and it is counted twice (in Today and for the task). Use one tab for the timer.

Data is saved under `pomosheesh:v2`. Data from v2.0 (`pomosheesh:v1`) is migrated on first load and left in place, so an older open tab can't overwrite it.

## Fonts and credits

The pixel faces are self-hosted through Fontsource, so there are no requests to third-party font servers: [Jersey 10](https://fonts.google.com/specimen/Jersey+10), [Silkscreen](https://fonts.google.com/specimen/Silkscreen) and [Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans), all under the SIL Open Font License.

## License

This project is open source and available under the MIT License.
