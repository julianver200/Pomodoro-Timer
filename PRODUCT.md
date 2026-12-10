# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The primary audience is people looking at a portfolio: recruiters, peers and reviewers judging the author's front-end craft. They open the site, try the timer and task list for a minute or two, and judge how polished, considered and robust it feels. A secondary audience is anyone using it as an everyday focus timer while studying or working, including the author.

## Product Purpose

Tomato is a Pomodoro focus timer with a small task list. It runs the focus / short break / long break cycle, counts the sessions completed today, and keeps a short list of things to do during the sessions. It exists as a showcase project. Success means a visitor finds it immediately usable and remembers it as distinctly well made.

## Positioning

A one-screen focus tool where the timer, the cycle and the tasks are the whole product: no accounts, no feeds, no upsell. Its claim is craft and correctness (a drift-free timer, state that survives reloads, sensible cycle rules) rather than feature count.

## Operating Context

It's used in a browser tab next to work, often in the background. The tab title and end-of-session chime or notification bring the visitor back. Sessions are 25 / 5 / 15 minutes by default, with a long break every 4 focus sessions, and all of these can be changed in Settings. Everything is stored in the browser's localStorage. Keyboard shortcuts: Space, S, 1/2/3.

## Capabilities and Constraints

- Modes: focus, short break, long break. Controls: start/pause, skip, switch mode, reset today.
- The counters are for today and roll over at midnight. Tasks can be added, edited inline, checked off, deleted, and cleared when completed.
- Settings: the three durations, the long-break interval, auto-start, sound, notifications.
- Stack: React + Vite + TypeScript, a static build, no backend.
- Name: Tomato (renamed from the working name "Pomosheesh" on 2026-12-10). Saved data keeps its `pomosheesh:*` storage keys, so nothing is lost.
- Not included: reports/statistics pages, accounts and sign-in, syncing across devices.

## Evidence on Hand

There are no testimonials, user counts or metrics, and none may be invented. The only real content is the app itself and its source repository.

## Product Principles

1. The timer is the product: it must be correct before it is beautiful.
2. One screen, nothing to learn: every control is visible or one keystroke away.
3. Craft is the pitch: the details a reviewer notices are where the effort goes.
4. Quiet while you work, clear when a session ends.

## Accessibility & Inclusion

WCAG 2.2 AA: full keyboard operation with visible focus, the active mode exposed to assistive tech, session changes announced politely, reduced motion respected, and no horizontal scroll at 360 px.
