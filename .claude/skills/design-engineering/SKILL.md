---
name: design-engineering
description: Design-engineering checks for this portfolio site. Use when planning, writing or reviewing any change to its layout, styling, visible copy, motion, gestures, responsive behavior, accessibility, lightbox, charts or project previews, and when Alan corrects a design choice.
---

# Design engineering for the portfolio

`DESIGN.md` wins wherever it differs from this file. This skill covers what it and `/ui-lint` leave open: whether a change
earns its place, what happens when an action is interrupted, and how the page holds up under bad conditions. Sources and
the evidence for each rule (P1, M1...) are in `references/sources.md`; read it only to question a rule or revisit a source.

Work the sections a change touches. A copy fix needs P and C, a new transition needs P, M, S and A.

## Keep as it is

Refining never turns into redesigning. Unless Alan asks for that specific change, keep: the "Selected Work" heading and its
styling, section order and hierarchy, fonts, palette, colour blocks and hard shadows, the gold graduation cap, existing
approved motion, chart and demo behavior, both themes, live links, verified metrics, and the public résumé with its privacy
rules. A finding about one of these is reported, not fixed.

## P. Purpose

- **P1** Name what the change helps a visitor do or understand. If there is no answer, leave it out.
- **P2** Look for the generic version: if an unrelated person's site could use the element unchanged, make it specific with
  a real fact or real screenshot, or drop it. This site's bold look is a decision, not a symptom.
- **P3** Fix what is broken before what is merely unpolished.

## C. Copy

- **C1** Say each thing once. Buttons and links name the action or destination.
- **C2** An error says what failed and what to do next.

## M. Motion

- **M1** Name the job: feedback, orientation or continuity. If it only decorates, skip it. Seen often means shorter or none.
- **M2** Don't add animation to an action started from the keyboard. Approved motion that already runs there stays until
  Alan decides otherwise.
- **M3** State changes on the press. Animation follows and never blocks, queues or ignores the next press.
- **M4** A reversal starts from what is on screen now, not from either end. Read the intended state, not a flag such as
  `hidden` that only updates when the exit finishes.
- **M5** Test it: reverse at about 30% and 70%, toggle five times fast, press Escape halfway. The last press decides the
  state, and focus goes back to the control that opened it.
- **M6** Drag is for the lanyard badge only. It follows the pointer 1:1, survives a cancelled or lost pointer, and always
  has a tap and a keyboard route.
- **M7** Animate transform and opacity. If something stutters, measure the cause before adding `will-change` or a rewrite.
- **M8** Reduced motion removes travel and keeps the information. Exceptions Alan approved are listed in `DESIGN.md`.

## R. Responsive and touch

- **R1** New hover styles that reveal or move something sit inside `@media (hover: hover)`, and nothing is hover-only.
- **R2** Never lock zoom. `touch-action: none` belongs only on the badge. Any new text input is at least 16px.
- **R3** For a full-height element use `svh`. `dvh` resizes while the page scrolls, so use it only when that is wanted.
- **R4** `env(safe-area-inset-*)` on its own proves nothing. Check the viewport tag and a real iPhone.

## S. Stability and bad conditions

- **S1** Load cold and slow at 390 and 1440px. Text, images and fonts arriving late must not push content. Fix the cause
  (reserved size, matching fallback) instead of hiding the shift. Movement that a tap, click or key press is expected to cause, such as opening details, is
  fine when it follows at once. Test everything else as unexpected, including content that lands late after an interaction.
  The CLS metric skips only shifts within 500ms of such input, and scrolling or dragging doesn't count as input.
- **S2** Check after-load changes too: swapped labels, opened details, dialogs, the scrollbar.
- **S3** Break it with believable extremes: a 40-character name, one item, many items, a failed image, a failed video.
  Shortened text keeps its full value reachable.
- **S4** Text and links work before scripts, video and web fonts arrive.

## A. Accessibility

- **A1** Use the native element first. An accessible name contains the visible label.
- **A2** Focus is visible, isn't covered by the header or dock, and appears at once.
- **A3** Nothing is lost at 320px wide, at 200% zoom, or with a visitor's own text spacing (line 1.5, letter .12em, word
  .16em, paragraph 2em).
- **A4** Touch targets stay 44px, this site's standard. WCAG 2.2 AA (SC 2.5.8) asks for 24 by 24px. A target under 44px but at
  least 24px misses only the site standard. Below 24px, check the exceptions before calling it a WCAG failure: enough
  spacing around it, an equivalent control on the page, inline in text, sized by the browser, or essential.
- **A5** Motion that starts by itself and runs over five seconds beside other content can be paused.
- **A6** Meaning survives without colour and in forced colors. Status text that appears without focus is announced.

## Report

Per finding: P0 (blocks a visitor), P1 (serious), P2 (noticeable) or P3 (small), then `file:line` or the control, what
happens, and how it was measured. Mark anything inferred from code as inferred. Emulation is not a real device. Outside the
asked scope, report and stop.

## When Alan corrects a design choice

Propose a rule from it, with his words and the date, and wait for his OK before writing it to `DESIGN.md`. Don't make up a
reason he didn't give. Don't turn a one-off into a rule. If a script in `tools/` can check it, suggest that instead of prose.
