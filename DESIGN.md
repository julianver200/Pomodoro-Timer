---
name: Tomato
description: A one-screen Pomodoro timer printed in 1-bit pixels, where elapsed time is an ordered dither.
colors:
  ground: "#0d0d0d"
  panel: "#1d1b22"
  line: "#383540"
  ink: "#fff1e6"
  muted: "#9e968f"
  accent: "#e63946"
  accent-strong: "#a11d2b"
  on-accent: "#0d0d0d"
  on-accent-strong: "#fff1e6"
  neutral: "#9e968f"
typography:
  display:
    fontFamily: "'Jersey 10', 'Silkscreen', monospace"
    fontSize: "clamp(64px, 52cqi, 260px); focus view max(64px, min(52cqi, (100dvh - 320px) * 0.75))"
    fontWeight: 400
    lineHeight: 0.9
    letterSpacing: "0.02em"
    fontFeature: "tnum"
  headline:
    fontFamily: "'Silkscreen', monospace"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: "20px"
    letterSpacing: "0.08em"
  wordmark:
    fontFamily: "'Silkscreen', monospace"
    fontSize: "20px"
    fontWeight: 700
    letterSpacing: "0.16em"
  title:
    fontFamily: "'Pixelify Sans', system-ui, sans-serif"
    fontSize: "clamp(20px, 2.2vw, 28px)"
    fontWeight: 500
    lineHeight: 1.15
  body:
    fontFamily: "'Pixelify Sans', system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  task:
    fontFamily: "'Pixelify Sans', system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.25
  button:
    fontFamily: "'Silkscreen', monospace"
    fontSize: "16px"
    fontWeight: 400
    letterSpacing: "0.08em"
  label:
    fontFamily: "'Silkscreen', monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
    letterSpacing: "0.08em"
  hint:
    fontFamily: "'Pixelify Sans', system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
rounded:
  none: "0px"
spacing:
  rule: "2px"
  u: "4px"
  u-2: "8px"
  u-3: "12px"
  u-4: "16px"
  u-5: "20px"
  u-6: "24px"
  u-8: "32px"
  u-12: "48px"
  u-14: "56px"
motion:
  duration:
    state: "120ms"
    stamp: "360ms"
  timingFunction:
    state: "steps(2)"
    stamp: "steps(3, end)"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "0 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.accent-strong}"
    textColor: "{colors.ink}"
  button-secondary:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "0 24px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
  button-lg:
    height: "64px"
    width: "176px"
  button-sm:
    padding: "0 16px"
    height: "40px"
  button-tertiary:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    borderColor: "{colors.line}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "40px"
  mode-tab:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 28px"
    height: "44px"
  mode-tab-active:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
  input:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.ink}"
    typography: "{typography.task}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "48px"
  checkbox:
    backgroundColor: "{colors.ground}"
    rounded: "{rounded.none}"
    size: "20px"
  checkbox-checked:
    backgroundColor: "{colors.accent}"
  now-marker:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    fontWeight: 700
  timer-panel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.display}"
    rounded: "{rounded.none}"
    padding: "clamp(24px, 4vw, 40px) clamp(20px, 5.5vw, 80px) clamp(24px, 4vw, 56px)"
  today-square:
    backgroundColor: "{colors.accent}"
    rounded: "{rounded.none}"
    size: "16px"
  dialog:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "32px"
    width: "min(520px, calc(100vw - 32px))"
---

# Design System: Tomato

## Overview

**Creative North Star: "The Printed Clock"**

Time here is printed, not drawn. The screen reads like a 1-bit bitmap: Warm Cream ink on an Obsidian canvas, a Charcoal Plum card for the clock, hairline-free 2px rules, and no curves anywhere. As a session runs, an ordered dither in Tomato Pop advances across the timer card in whole 4px columns, so elapsed time is a texture that accumulates rather than a ring that sweeps. The category's centred card and progress ring are deliberately absent.

The system is dense but calm. One screen holds the countdown, the task being worked on (NOW), the task list and today's finished sessions; nothing is hidden behind navigation. When a focus session ends, a recall card asks what was just learned; it sits under the timer on the same plane as the clock and never interrupts it. Three pixel faces divide the labour: chunky Jersey 10 digits for the clock, Silkscreen capitals for anything that is a control or a label, and Pixelify Sans for the words the user wrote. Red is a state colour, never decoration: it marks what is active, primary, done or elapsed.

Motion is stepped, never eased, and there is exactly one authored moment: a finished session stamps a square into Today. The product's one character is its logo: a 16×16 pixel tomato with a face that follows the timer (smiling when idle, determined while focusing, resting with its eyes closed on a break). It appears in the top bar, the focus view, the empty task list, the favicon and the app icons, and nowhere else; everything else carries the palette through type, rules and dither alone.

**Key Characteristics:**
- 1-bit bitmap grammar in the user's own "Cyber Tomato" palette.
- Zero radius, 2px rules, spacing on a 4px unit.
- Ordered-dither tiles (25% and 50%) are the only texture.
- Three pixel typefaces with fixed jobs; no synthesised weights, no font smoothing.
- Stepped motion only; one stamp animation; everything still under reduced motion.
- Four colour themes over one unchanging world: only the colour tokens change between them.

## Colors

A near-black, warm-cream 1-bit world with a single tomato red that only ever means "this state is on".

### Primary
- **Tomato Pop** (`accent`): the active mode tab, the filled primary button (Start/Pause/Resume, Add, Save), checked checkboxes, a reached daily goal, focus outlines, text selection, the caret, the delete icon on hover, the elapsed dither, and focus squares in Today.
- **Crimson Berry** (`accent-strong`): hover and pressed state of the primary button only. It is the darker red the primary button falls to when touched, and it carries Warm Cream text.

### Neutral
- **Obsidian Ink** (`ground`): the page canvas, the fill of secondary buttons and inputs, and the text colour on Tomato Pop (`on-accent` holds the same value as a role token).
- **Charcoal Plum** (`panel`): the timer card and the Settings dialog surface. It is the one raised plane in the system.
- **Slate Ash** (`line`): structural rules only: top bar and footer dividers, task row separators, the Today divider, the timer card and dialog borders, the frames of tertiary buttons (Focus view, Settings), the page scrollbar's thumb, the task list scrollbar's track. At 1.6:1 on Obsidian it is never legible text; a tertiary button's label stays Warm Cream, so the frame only recedes.
- **Warm Cream** (`ink`): all primary text, the digits, and the 2px borders of every primary and secondary control (buttons, inputs, checkboxes, mode tabs).
- **Muted Cream** (`muted`): secondary text: the cycle caption, the footer, placeholders, empty states, done tasks, hints (6.7:1 on Obsidian, 5.9:1 on Charcoal Plum). Derived by the builder; not part of the supplied palette.

- **Neutral** (`neutral`): finished and over-estimate states (the squares of a done task, grey over-estimate squares, done task text). It is always a grey, never in the accent's hue family. It equals Muted Cream in every theme except Retro Handheld, whose muted colour is a pink.
- **On Crimson** (`on-accent-strong`): text on the primary button's hover and pressed fill.

### Themes
The colours above are the **Cyber Tomato** token set, the default. Every theme sets the same eleven roles as custom properties under `[data-theme]` in `src/styles/tokens.css`; fonts, rules, radius, dither and motion never change. `src/theme/theme.test.ts` checks every theme for WCAG AA: ink, muted and neutral on ground and panel at 4.5:1 or more, text on both accents at 4.5:1 or more, and the accent against ground and panel at 3:1 or more.

| Role | Cyber Tomato | Retro Handheld | Cozy Night Desk | Light |
| --- | --- | --- | --- | --- |
| ground | #0d0d0d | #0a080d | #141218 | #fff1e6 |
| panel | #1d1b22 | #1a0f16 | #2a2430 | #fbe3d3 |
| line | #383540 | #3a1a24 | #3d3544 | #d4b4a0 |
| ink | #fff1e6 | #ffecec | #f4efea | #0d0d0d |
| muted | #9e968f | #ff8a8a | #b3aaa3 | #5f5751 |
| neutral | #9e968f | #b0a6aa | #b3aaa3 | #5f5751 |
| accent | #e63946 | #d91e36 | #c94a4a | #e63946 |
| accent-strong | #a11d2b | #6e0d1c | #e88d72 | #a11d2b |
| on-accent | #0d0d0d | #ffffff | #000000 | #0d0d0d |
| on-accent-strong | #fff1e6 | #ffecec | #141218 | #fff1e6 |

Retro Handheld and Cozy Night Desk are the user's palettes: every hex they supplied is kept, and the colours they lacked (a light ink, a panel, text on the accent, the neutral) are derived helpers. Light is derived from Cyber Tomato, with Obsidian ink on Warm Cream. **System** uses the Light tokens when the OS prefers light and Cyber Tomato otherwise, and follows the OS live. An inline script in `index.html` sets `data-theme` before first paint; the favicon and the `theme-color` meta are rebuilt from the live tokens.

### Named Rules
**The Only Colour Changes Rule.** A theme is a token set. If a new theme needs a different font, radius, rule weight or texture, it is a different world, not a theme.

**The Neutral Is Grey Rule.** States that mean "finished" or "past the plan" use `neutral`, which is never the accent's hue. Red is kept for what is on.

**The Obsidian-on-Tomato Rule.** Text on Tomato Pop is always Obsidian Ink (4.7:1); Warm Cream on Tomato Pop fails at 3.8:1. When the primary button hovers or presses, both colours flip together: Crimson Berry fill with Warm Cream text (7.0:1).

**The Ash Is Not Ink Rule.** Slate Ash draws rules, borders and tracks. It never colours text, icons or anything that must be read.

**The Red Means On Rule.** Tomato Pop marks state (active, primary, done, elapsed, focused) and nothing else. If an element is red, the user can say what state it is in.

## Typography

**Display Font:** Jersey 10 (with Silkscreen, monospace)
**Body Font:** Pixelify Sans (with system-ui, sans-serif)
**Label/Mono Font:** Silkscreen (with monospace)

**Character:** Three pixel faces, each with one job. Jersey 10 gives the clock a heavy, legible bitmap presence; Silkscreen capitals make every control read as hardware; Pixelify Sans keeps the user's own task text soft and readable. All are self-hosted through @fontsource (latin subsets).

### Hierarchy
- **Display** (Jersey 10, 400, clamp(64px, 52cqi, 260px), line-height 0.9, tabular numerals): the countdown only. It scales with the timer card's inline size, not the viewport. In the focus view it grows to `max(64px, min(52cqi, (100dvh - 320px) * 0.75))`, as large as the panel's width and the window's height allow, with no fixed cap.
- **Headline** (Silkscreen, 700, 16px, 20px line, 0.08em, uppercase): section headings (Tasks, Today, the Settings dialog title). The wordmark is a step above, at 20px and 0.16em tracking, so it is the one loudest label on the page.
- **Title** (Pixelify Sans, 500, clamp(20px, 2.2vw, 28px), line-height 1.15): the NOW task inside the timer card.
- **Body** (Pixelify Sans, 400, 16px, line-height 1.5): empty states and settings copy. Task rows and inputs set Pixelify Sans at 18px (line-height 1.25 in rows).
- **Button** (Silkscreen, 400, 16px, 0.08em, uppercase): default buttons; 20px on the large timer buttons, 12px on small ones.
- **Label** (Silkscreen, 400, 12px, 16px line, 0.08em, uppercase): counts, the NOW marker (700) in a task row, mode tabs, legends, `kbd` keys, footer. The NOW label inside the card is Silkscreen 700 at 16px. Static labels (counts, Today's goal and estimate lines) are Muted Cream and never underlined; labels you can click (Clear completed, Reset today, When?, Source on GitHub) carry the 2px underline. Sentences are never set in Silkscreen: the cycle caption is Pixelify Sans 16px Muted Cream.
- **Hint** (Pixelify Sans, 400, 14px, `--step-hint`): settings hints and field suffixes.

### Named Rules
**The Three Faces Rule.** Digits are Jersey 10, controls and labels are Silkscreen capitals tracked at 0.08em, and anything the user typed or reads as a sentence is Pixelify Sans. A fourth face, or a face doing another's job, breaks the world.

**The Real Weights Rule.** Only Jersey 10 400, Silkscreen 400/700 and Pixelify Sans 400/500 are loaded, and `font-synthesis: none` with font smoothing off keeps them crisp. A new weight means loading the real file, never letting the browser fake it.

## Layout

A two-column app shell under a top bar and above a footer, both separated by 2px Slate Ash rules. At 1024px and wider the main area is a grid of a timer column and a side column in an 896:392 ratio (side column at least 336px, so the add form's placeholder and three large timer buttons both fit at 1024), 56px apart, centred at a 1440px maximum, with 48px block padding and a fluid inline gutter of clamp(16px, 3.4vw, 48px) shared by top bar, main and footer. The timer column runs mode tabs (16px under them), the timer panel (minimum height clamp(240px, 40vh, 400px)), the controls 24px below, then the Today strip, which also carries the cycle caption; the side column holds Tasks alone. At 1280×800 the Today strip is inside the first viewport.

Below 1024px everything collapses to one column with a 40px gap, and the task list grows with the page instead of scrolling inside it. At 520px and below the mode tabs stretch to full width, Start and Skip (and +5 min, when shown) split the row equally, never wrapping a label (with three buttons they step down to 16px text and 8px padding), the NOW task wraps under its label, the main area's block padding drops to 24px, and the Settings number fields drop their suffix to a new line. At 520px and below the top bar stays one row: Focus view and Settings become 40px square buttons showing 9×9 pixel icons (four corners around a square; three slider lines), their labels kept as accessible names. Nothing scrolls horizontally at 360px.

**Focus view** is a layout mode of the same screen, not a second page: the top bar, mode tabs, Today strip, side column and footer are hidden and `inert`, and the timer panel fills the window under a small bar (the "Focus view" label, Full screen where supported, Exit). It keeps the countdown, the NOW line with its squares (the task text in full; the main view clamps it to two lines), and Start and Skip (and +5 min); the cycle caption goes with the Today strip. When the recall card opens in the focus view, the panel drops its minimum height and the countdown gives up the card's height (`(100dvh - 720px) * 0.75` in place of `- 320px`), so the card stays in the window.

Spacing and box sizes are multiples of the 4px unit (`u`): 8, 12, 16, 20, 24, 28, 32, 40, 48 and 56px are the steps in use, and control heights are 40, 44, 48 and 64px. The 2px rule is the half-step: borders, outlines, outline offset, the button press, the dither pixel and the reached goal's vertical padding. The timer card's padding and minimum height are fluid clamps. Task and input text (18px), settings hints and field suffixes (14px, the `hint` token) sit off the 4px type steps; the contract's "every size is a multiple of 4" is true of space, not of all type.

### Named Rules
**The 4px Unit Rule.** Space is counted in 4px units and borders in 2px rules. Do not introduce odd spacing values.

## Elevation & Depth

Flat. There are no drop shadows, offset shadows, blurs or glows. Depth is tonal and drawn: the Charcoal Plum timer card and dialog sit on Obsidian behind a 2px Slate Ash border, and the modal backdrop is Obsidian at 80%. The only `box-shadow`s in the build are 2px inset lines drawn with shadow syntax, not elevation: the Tomato Pop leading edge of the dither (also in the theme swatches) and the drop line above a task while reordering.

### Named Rules
**The Flat Print Rule.** Surfaces separate by tone and 2px rules, never by shadow. If something must stand forward, it gets the Charcoal Plum plane or a border, not a shadow.

## Shapes

Every corner is square: `border-radius: 0` is set globally. Forms are rectangles outlined in 2px Warm Cream (controls) or 2px Slate Ash (structure). Joined controls share borders instead of gapping: mode tabs are divided by internal 2px rules, and the task input meets its Add button with no border between them. Icons are drawn on a pixel grid with `crispEdges` (the 8x8 delete cross, the 6-dot grip, the select chevron, and the 16x16 Tomato logo). The ordered-dither tiles are 4px squares of 2px pixels, built from hard-stop conic gradients: a 25% tile for elapsed time and a 50% checkerboard for short-break squares.

### Named Rules
**The Zero Radius Rule.** No rounded corners, pills or circles anywhere, including checkboxes and focus outlines.

## Motion & Micro-interaction

All motion is stepped; no element uses an easing curve.

- **Button colour change:** background and text colour shift in 2 steps over 120ms on hover.
- **Button press:** an immediate 2px downward translate on `:active`, not transitioned.
- **Elapsed dither:** not an animation. Its width is the elapsed fraction rounded down to whole 4px columns, so it advances by visible pixel columns as the clock ticks. Because it is state, it still advances under reduced motion.
- **Session stamp:** a new Today square scales from 2.5x to 1x and fades in, in 3 steps over 360ms. Squares present at load do not animate. This is the system's one authored moment.

Under `prefers-reduced-motion: reduce` every animation and transition is removed; states switch instantly.

### Named Rules
**The Stepped Motion Rule.** Movement happens in discrete frames (`steps()`), never on a curve. A new motion must name its step count.

**The One Moment Rule.** Only a finished session gets an authored animation. Everything else is a state change.

## Voice & Content Strategy

Short, plain and a little warm. Source copy is sentence case; CSS uppercases every Silkscreen role, so labels and buttons render in capitals while task text and sentences stay as written. Buttons are single verbs or verb phrases: Start, Pause, Resume, Skip, Add, Save, Cancel, Settings, Reset today, Clear completed. Captions speak to the moment: "Focus 1 of 4 before the long break", "Short break. Stand up, look away.", "Long break. You earned it." Empty states say what to do next: "Add a task to focus on", "Nothing yet. The first open task becomes NOW.", "No sessions yet today." Counts use a middle dot separator ("4 tasks · 1 done"). Spelling is British ("Behaviour"). NOW is the product's word for the first open task.

## Components

### Buttons
Hardware-like, square and outlined; they invert on hover. Every hover colour sits inside `@media (hover: hover)`, so on touch screens it never sticks after a tap; pressed and focus states still show.
- **Shape:** square corners, 2px Warm Cream border, 48px minimum height, 24px inline padding.
- **Primary:** Tomato Pop fill and border with Obsidian text. Used for Start/Pause/Resume, Add and Save. Hover and press fall to Crimson Berry with Warm Cream text.
- **Secondary:** Obsidian fill, Warm Cream border and text. Hover inverts to a Warm Cream fill with Obsidian text.
- **Tertiary:** a secondary button whose frame is Slate Ash at rest, turning Warm Cream on hover (and inverting like any secondary). Used for Focus view and Settings, so only the timer's own controls are drawn at full ink.
- **Sizes:** large (64px tall, 176px minimum width, 20px text) for the timer's Start, Skip and +5 min; small (40px, 16px padding, 12px text) for the tertiary buttons and the focus view bar; on phones the tertiary buttons are 40px squares with a pixel icon.
- **Focus:** 2px Tomato Pop outline offset by 2px (global for every focusable element).
- **Disabled:** border and text drop to Warm Cream mixed 45% into Obsidian; a disabled primary loses its fill.
- **Text link:** Silkscreen 12px capitals with a 2px underline drawn as a bottom border (Clear completed, Reset today, the footer's Source on GitHub). Clear completed shows only when a task is done, and hands focus to the New task field when it goes.

- **+5 min:** a large secondary button after Skip, shown only while a focus session is running or paused (shortcut E). Disabled when another 5 minutes would pass the 120-minute cap.

### Mode Tabs
- **Style:** a joined strip of three Silkscreen 12px tabs, 44px tall, inside one 2px Warm Cream border with 2px internal dividers.
- **States:** the active mode (exposed as `aria-pressed`) fills Tomato Pop with Obsidian text; hover tints the ground with 10% Warm Cream.

### Timer Panel (signature)
The Charcoal Plum card with a 2px Slate Ash border that holds the countdown and the NOW line. Behind them, the elapsed dither (the 25% Tomato Pop tile) grows from the left edge in whole 4px columns, finished by a 2px Tomato Pop leading edge. The NOW line carries a 32px checkbox (24px on mobile), the Silkscreen 700 NOW label and the task in Pixelify Sans 500 (at most two lines in the main view), with the checkbox and label on the task's first line. Under the task text sit its start cue, "When: after lunch, at the library desk", in Muted Cream Pixelify Sans 16px (16–20px in the focus view, always smaller than the task), and its pomodoro squares, so the line has one left edge and nothing floats at the far right. On phones the checkbox and label take a line of their own above the task.

### Inputs / Fields
- **Style:** 48px tall, 2px Warm Cream border, Obsidian fill, square corners, Pixelify Sans 18px, Muted Cream placeholder, Tomato Pop caret.
- **Focus:** the global 2px Tomato Pop outline.
- **Variants:** inline task edit (40px tall); number fields (96px wide, tabular numerals; 80px on mobile).

### Checkboxes
- **Style:** 20px square, 2px Warm Cream border, transparent until checked; checked fills Tomato Pop edge to edge with no tick mark.

### Task Rows
- **Style:** 56px minimum height, separated by 2px Slate Ash rules; grip, checkbox, Pixelify Sans text (click to edit inline) and a 40px pixel-cross delete button that turns Tomato Pop on hover. The grip, checkbox and delete line up on the task's first text line (28px down), never the middle of a tall row.
- **Planning controls:** with a fine pointer, the estimate select and "When?" show only on the row under the pointer, the row holding focus, and the NOW row. They fade by opacity, so keyboard users still reach them. A row with nothing else under its text (no squares, result or notes) keeps no blank line for them: they float at the end of the first line, left of the delete button, on the ground colour, and stand aside while the row is being edited. On touch screens they always show, in the meta line. A done task has no estimate select.
- **Done:** text turns Muted Cream with a 2px line-through.
- **NOW row:** a one-line handle on the task the panel shows in full: the text clamped to one line, "Now" in Silkscreen 700 12px Warm Cream capitals first in its meta line, then its estimate and "When?" (which edits an existing cue too). It shows no squares or cue of its own; the panel has them. Not red. The row stays because it holds the task's edit, estimate, cue, reorder and delete.
- **Touch:** on coarse pointers every row control has a 44px tap area. The checkbox's label is a 44px column the row's full height; the grip (32×44), delete (44×44) and Clear completed grow invisibly past their drawn size; the text button and the estimate select are 44px tall. With a mouse the row is unchanged.
- **Estimate feedback:** a finished task with an estimate shows "took 3 · planned 2" in Silkscreen 12px `neutral` (a finished state, never the accent), between its squares and its estimate select.
- **Notes:** a task with recall notes shows a "Notes (n)" text link in its meta line (`aria-expanded`). Expanded, the notes take a line of their own at the bottom of the row (the row is `flex-wrap`), indented to the task text (68px, or 36px with no grip), so the row's controls stay beside the task text. Each note is a Muted Cream label time (plus the date when not today) with a Delete text link on the same line, and the note in Pixelify Sans 16px, `pre-wrap`, newest first. No rule down the side: the times carry the structure. Delete offers Undo ("Note deleted.").
- **Start cue:** an open task without a cue shows a "When?" text link in its meta line, in Muted Cream (ink on hover) so a column of open tasks stays quiet. It opens an inline field (the inline-edit style, placeholder "I'll start when…", up to 80 characters): Enter or leaving the field saves, Escape cancels, blank clears. A set cue shows under the task text as "When: …" in Muted Cream Pixelify Sans 16px, and clicking it edits it. A done task hides its cue (unticking brings it back). Both controls name their task for screen readers ("When? Start cue for …", "When: …. Edit start cue for …"), like the row's other controls.
- **Overflow:** in the two-column layout, past four tasks the list stops growing at the height of its first four rows and scrolls. Its scrollbar is square and 8px wide: a 2px Slate Ash rule for the track and a 50% Tomato Pop dither for the thumb, solid Tomato Pop on hover and drag (Firefox: a thin bar, Tomato Pop on Slate Ash). Dragging a task near the list's top or bottom edge scrolls it; a newly added task scrolls into view.

### Today Squares
One line under the timer's controls: the Today headline, the squares (or "No sessions yet today."), the cycle caption ("Focus 1 of 4 before the long break") in Muted Cream Pixelify Sans 16px, and Reset today as a text link at the end. The squares and the caption both say where the day stands, so they share a line, and a finished session stamps in where the eye already is. On phones it wraps under the headline. The per-kind counts are visually hidden (the squares already show them) but read to screen readers.

16px squares with 2px borders, 8px apart: focus sessions are solid Tomato Pop, short breaks are the 50% Tomato/Obsidian checkerboard with a Warm Cream border, long breaks are hollow Obsidian with a Warm Cream border. Up to 24 show, then a "+n" count. New squares stamp in.
- **Daily goal:** with a goal set in Settings (0–16, 0 is off and the default), a Muted Cream label line "Goal: 3 of 8 focus sessions" follows the squares. Reached, it becomes a Tomato Pop block (Obsidian text, 2px by 4px padding) ending "· reached": the goal is a state that is now on. The live region says "Daily goal reached." once a day, inside the session-end message.
- **Within estimate:** "Within estimate: 2 of 3 finished today", a label line shown only when a task with an estimate was checked off today.

### Tomato Logo
The 16×16 pixel tomato in `src/brand/tomato.ts`, the one source for every use (the inline SVG component, the live favicon, and `scripts/make-icons.mjs`, which writes `public/favicon.svg` and the PWA icons in Cyber Tomato). Layers take theme roles: body `accent`, lower-right shade `accent-strong`, shine `--logo-shine`, leaves and stem `neutral`, eyes and mouth `--logo-face` (the darkest colour: `ground` on dark themes, `ink` on Light). Shown only at whole multiples of 16px, so each art pixel stays square: 32px beside the "Tomato" wordmark (2px pixels, the world's own pixel size) and in the focus view bar, 64px in the empty task list. Decorative (`aria-hidden`); the wordmark carries the name. The face swaps instantly with the timer state, with no animation, and the tab favicon swaps with it.

### Pomodoro Squares
10px squares with 2px borders, 4px apart, after a task's text and on the NOW line (16px in the focus view). Finished sessions are solid accent; sessions still to do against the estimate are hollow with a `neutral` border; sessions over the estimate are a `neutral` 25% dither, never the accent. A done task's squares turn `neutral`. Without an estimate at most 8 show, then "+n". A visually hidden sentence ("4 pomodoros, estimate 3") carries the meaning.

### Selects
Native `<select>`s with `appearance: none` and a 7×4 pixel chevron (crispEdges mask) at the right, shown at rest so touch users see a menu. Settings selects take the input style (48px, 2px ink border). The estimate select on task rows is quiet: Silkscreen 12px in Muted Cream, no border until hover or focus, with the chevron always visible when the select itself shows (see Task Rows, planning controls); on the add form it is joined between the input and Add.

### Drag Handle
A 6-dot pixel grip (crispEdges SVG) at the start of each task row, in a 24×40px button, `touch-action: none` on the handle only. While dragging, the row takes the panel fill, its grip turns accent, and a 2px accent drop line marks where it will land. Alt+↑/↓ moves the task one place. Hidden when there is a single task.

### Settings Dialog
A native modal on the Charcoal Plum plane with a 2px Slate Ash border, at most 520px wide, 32px padding, over an 80% Obsidian backdrop. Fieldsets use Silkscreen legends; actions sit bottom right (Cancel secondary, Save primary).
- **Theme picker:** a radio group of tiles, top-aligned in a `minmax(76px, 1fr)` grid. Each swatch is a tiny timer panel in its theme: panel colour, a 2px line border, a dither strip with an accent leading edge and an ink block (System shows its light and dark halves). The chosen theme gets an accent frame and an accent-filled name, stronger than the focus ring; the dialog opens with focus on the chosen theme. Picking previews the theme live; Cancel reverts.
- **Lengths:** above the three length fields, a Presets strip in the Mode Tabs style: Classic (25/5/15), Easy start (10/3/10) and Deep work (50/10/20). Pressing one fills the fields (nothing applies before Save). The preset the fields match is pressed (accent fill); when none matches, a Muted Cream "Custom" label follows the strip. At 520px and under the strip is three equal columns whose labels wrap, so no segment is left alone on a second line. The presets claim nothing about which is best.
- **Sound:** the chime checkbox, then rows of a 96px label, the control, and an action or value: the chime select with a Preview button, and a volume range with a 4px ink track and a 16px square accent thumb, its value ("80%", or "Muted") on the right. Then the tick checkbox.

### Recall Card
Shown under the timer (also in the focus view) after a live focus session that credited a task. The Charcoal Plum plane with a 2px Slate Ash border, 24px block padding and a fluid 16–32px inline padding, 32px below the timer bar. A Silkscreen headline "What did you just learn?", a Muted Cream Pixelify hint naming the task it saves to (the task name in ink), a 3-row textarea in the input style (up to 500 characters, a "450 / 500" label count near the cap), then Skip (secondary; accessible name "Skip note", since the timer's Skip is on screen too) and Save (primary) at the right. It takes focus only from where focus rests (the page, the timer controls, the focus view heading), never from someone typing. Escape closes it before it leaves the focus view. It has no entrance animation: the session stamp stays the one moment. If its task is deleted while it's open, it says "Task was deleted." and offers only Close.

### Focus View Bar
The bar above the full-window panel: a Silkscreen "Focus view" label (focused on entry), and small secondary buttons for Full screen / Exit full screen and Exit.

### Update Bar
A non-modal `role="status"` bar fixed at the bottom right on the panel plane with a 2px line border: "Update available." in label type, a small primary Reload and a small secondary Later. It and the Undo bar share the `.toast` style.

### Undo Bar
Deleting a task, Clear completed and Reset today act at once and offer Undo instead of asking first. The same toast, fixed at the bottom left so it never covers the update bar: "Task deleted.", "Cleared 2 completed.", "Today reset." or "Focus session discarded." in label type and a small primary Undo (also Ctrl/Cmd+Z outside text fields). It stays 8 seconds, held while pointed at or focused; only the latest action is offered. Undone tasks return to their old places around tasks added since. Switching modes (tab or 1/2/3) while a session is running or paused offers it back the same way; switching from an idle timer offers nothing. Reset today's and a mode switch's Undo are withdrawn once the timer changes again. The live region announces the action and that Undo is available.

### Keyboard Keys
`kbd` keys in the footer (Space, S, 1 2 3, E, F) are Silkscreen 12px in Warm Cream with no frame; their descriptions stay Muted Cream. The legend is hidden on screens with no hover (touch), where there is usually no keyboard.

## Do's and Don'ts

### Do:
- **Do** set text on Tomato Pop in Obsidian Ink, and flip to Warm Cream only on the Crimson Berry hover/press state.
- **Do** keep Tomato Pop for state: active, primary, done, elapsed, focused.
- **Do** separate surfaces with the Charcoal Plum plane and 2px rules.
- **Do** count space in 4px units and draw every border at 2px.
- **Do** use Jersey 10 for digits, Silkscreen capitals at 0.08em for controls and labels, and Pixelify Sans for user text.
- **Do** step every motion with `steps()` and remove it under reduced motion.
- **Do** show progress as dither or pixel squares that advance in whole pixels.
- **Do** draw icons on a pixel grid as inline SVG with `crispEdges`.
- **Do** add a theme as a full token set, and run the contrast test.
- **Do** colour finished and over-estimate states with `neutral`.
- **Do** draw the Tomato from `src/brand/tomato.ts` at 16, 32, 48 or 64px only.

### Don't:
- **Don't** use Slate Ash for text or icons.
- **Don't** put Warm Cream text on Tomato Pop.
- **Don't** round any corner.
- **Don't** add drop shadows, offset shadows, blur or glow.
- **Don't** use smooth gradients; gradient syntax is only for hard-stop pixel tiles.
- **Don't** ease motion on a curve or add a second authored animation.
- **Don't** show elapsed time as a ring or a smooth progress bar.
- **Don't** load a weight that isn't already self-hosted or let the browser synthesise one.
- **Don't** use a theme's muted colour for neutral states when it shares the accent's hue.
- **Don't** add tomato illustrations beyond the logo, or animate its face.
