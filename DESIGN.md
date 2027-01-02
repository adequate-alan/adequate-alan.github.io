---
name: Alan Muniz portfolio
description: A one-page portfolio for recruiters. Neo-brutalist colour blocks, dark first, plain professional copy.
colors:
  ink: "#141414"
  green: "#5fe0a0"
  pink: "#ff70ae"
  yellow: "#ffd23f"
  blue: "#7ea6ff"
  dark-bg: "#121212"
  dark-surface: "#1c1c1c"
  dark-text: "#f4efe6"
  dark-line: "#f4efe6"
  light-bg: "#f3ede1"
  light-surface: "#fffaf0"
  light-text: "#141414"
  light-line: "#141414"
typography:
  display:
    fontFamily: "Archivo, Arial Narrow, Impact, system-ui, sans-serif"
    fontWeight: 900
    fontStretch: "75%"
    primaryHeadingStretch: "100%"
    primaryHeadingTracking: "-0.045em"
    textTransform: uppercase
  subhead:
    fontFamily: "Archivo"
    fontWeight: 800
    fontStretch: "87.5%"
    textTransform: uppercase
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontWeight: "400-600"
  label:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    textTransform: uppercase
rounded:
  card: "14px"
  pill: "999px"
borders:
  card: "3px solid {line}"
  control: "2px solid {line}"
shadows:
  offset: "2px to 4px hard offset in {line}; project screenshots 10px in the project accent"
---

# Design System: Portfolio

The tokens live in `assets/style.css`: the base layer first, then the "Neo theme" override layer appended on Dec 2, 2026, which is what the site shows. This file explains them.

## Overview

A bold neo-brutalist look inspired by jellykit.site (Alan, Dec 2, 2026): colour blocks, thick borders, hard offset shadows, condensed uppercase headings. **Dark is the signature theme**; light keeps the same blocks on cream. The audience is a nontechnical recruiter who skims: market Alan, not one project.

- **One brutalist mode.** Colour blocks and hard shadows only. Never mix in soft shadows, gradients, glass, alpha borders or a second style.
- **The blocks mean something.** Yellow marks the current nav item and highlighted words, the hero headline in both themes included (Alan, Dec 23, 2026), green the primary action, pink callouts; each project card and shortcut has its approved accent: Adequate soft red (`pa-red`, #F57E7B), Draft Assistant gold (`pa-gold`, #EFB528), Financial Analytics white (`pa-white`, #FFFFFF). The Selected Work highlight uses the same soft red as Adequate on both themes (Dec 23, 2026).
- Explicitly rejected: staggered card reveals, scroll-triggered animation, parallax, buzzwords, exaggerated claims. One narrow, dated exception for scroll motion is recorded under "Motion experiment (Jan 2, 2027)"; outside it the rejection stands.

## Typography

- Archivo (variable width) for display: 900 at full width (100%) with -0.045em tracking for the hero, section, work, project and contact headings and About lead (Dec 22, 2026). Other display text retains its 75% width; subheads retain 800 at 87.5%. Inter for body copy. JetBrains Mono for small uppercase labels. Fonts are final unless Alan asks. Until Archivo arrives, `Archivo Stand-in` (the device's own bold sans, scaled to Archivo's measured width) holds its place so headings don't rewrap (Dec 25, 2026).
- Headings use `text-wrap: balance`, body copy `text-wrap: pretty`.

## Shapes and components

- Cards: 14px radius, 3px solid line border, hard offset shadow. Controls: 2px borders, pill buttons.
- Buttons press by dropping into their shadow (the neo-brutal press).
- Component spacing uses 4/8/12/16/24/32px (`--s-1` to `--s-6`); sections keep their 64 and 88px rhythm. Cards use `--card-pad` (24px, 16px on phones) with `--shadow-lg` for large panels and `--shadow-sm` for small cards (Dec 22, 2026).
- Icons are drawn at 12, 16, 20 or 24px (`--icon-sm` to `--icon-lg`), arrows included.
- Only clickable cards move on hover.
- Boxes are for cards and controls. A project's key figures share one ruled row, not a bordered box each (Dec 29, 2026).
- A project's Live demo, Code and report links follow its tagline, before the figures and details (Dec 29, 2026).
- "Selected Work" keeps its wording and its two-line styling on phones (Alan, Dec 22, 2026).
- Project screenshots sit under an accent title bar and open in a lightbox.
- Favicon: a black Archivo 900 "AM" on the pink block with a small green tag, a thick border and an offset shadow. The iPhone Home Screen icon is the same mark on cream.

## Content rules

- Tone: professional, understated, short descriptions, no buzzwords or exaggerated claims; state project subjects plainly (fantasy football, League of Legends).
- Spell "Resume" without accents. Public email is alanmuniz11k@gmail.com, the same as the public résumé (Dec 22, 2026); no phone number anywhere on the site.
- Never invent metrics. Figures on the site must match the résumé and the repos.
- Project order: Adequate, Draft Assistant, Financial Analytics. Financial Analytics does not move ahead of the shipped projects, also once it is complete (Alan, Jan 2, 2027, replacing the earlier "moves first once complete"). It keeps its explicit status and only verified simulated results; the finance positioning comes from the hero and the K&K experience.
- Bump the `style.css?v=` query whenever CSS changes (Pages caches for 10 minutes).

## Motion and interaction standard

From the 30-principle UI/UX audit (Dec 7, 2026). These rules are shared by Adequate, Draft Assistant and the portfolio; the site block after them overrides where it says so.

- **Frequency decides motion.** Actions done many times a session (sort, filter, select, edit, drag, lock) change state instantly. Only arriving surfaces move, and only rare actions (theme, lightbox) may take more than 140ms.
- **No artificial delay.** Nothing waits before it responds: no anticipation wind-ups, no stagger on data, no delay on a primary result. A secondary element may finish after the primary one (at most 60ms).
- **Arrive with a strong ease-out, leave faster with an ease-in.** Arrival `cubic-bezier(.16,1,.3,1)`; exit `cubic-bezier(.4,0,1,1)` at about 70% of the arrival; on-screen moves and crossfades `cubic-bezier(.4,0,.2,1)`.
- **Durations:** hover 100ms, selection 140ms, menus and popovers at most 140ms in and 90ms out, panels at most 220ms in and 160ms out, theme 200ms. Never over 250ms for anything opened repeatedly.
- **Come from somewhere.** A menu, popover or overlay arrives from its trigger and leaves toward it. Nothing scales from 0: start at 0.97 (0.95 reads as a zoom), or at the source element's own size.
- **No bounce, squash, arcs or rubber-banding.** Scroll overscroll stays native. (One exception: the portfolio's lanyard badge, rule 10 below.)
- **The theme switch is one crossfade** through View Transitions, never a transition on every element.
- **Sliding selection**: on tab bars, segmented switches and chip rows, the highlight slides from the old option to the new one (180ms, `--dur-slide`, `cubic-bezier(.16,1,.3,1)`). The state changes at once and only an inert copy of the highlight moves. Section switches (main tabs, sub-tabs, drawer tabs) fade the new section in (160ms, `--dur-swap`, opacity only). Tables, sorts, filters and search results never fade. Reduced motion: no slide.
- **Precision:** tabular figures for numbers that compare or change; concentric radii (inner = outer − padding); masked edges on sideways scrollers, never on data tables; `text-wrap: balance` on multi-line headings.
- **Targets:** 44px on touch (visible or an invisible hit margin), unchanged desktop density.
- **Animate `transform` and `opacity` only**, list transitioned properties explicitly (never `transition: all`), and keep animations interruptible.

### Animation rules from video 4 (Dec 7, 2026, shared)

Approved by Alan on Dec 7, 2026 ("Recommended set") for all three sites; each site block below says how it applies them.

1. **Entrance:** menus, popovers and tips grow from `scale(.97)` plus a fade, from the trigger side. In-page reveals don't scale.
2. **Press:** buttons only scale to .97, 100ms in and 160ms back. Never chips, tabs, rows or cards.
3. **Shake:** only on a failed submit, ±4px over 240ms, once, never while typing. The error message is the signal; the shake is extra.
4. **Steppers:** ‹ › controls slide the new content 14px in the direction of travel over 160ms.
5. **Disclosure:** a section the user opens grows from 0 to its height over 180ms (`grid-template-rows`, not `interpolate-size`); closing is instant; table rows only fade.
6. **Transform, not layout:** animate `transform` and `opacity`, never `width`, `height`, `top` or `left`, or other layout properties. Two intentional exceptions: the disclosure height in rule 5 (`grid-template-rows`, opening only) and Draft's sidebar marker, where profiling showed no cost.
7. **Theme:** one 200ms View Transition crossfade.
8. **Tooltip warm window:** a tip that opens within 400ms of another closing shows at once, without its delay or entrance.
9. **Velocity springs and swipe-to-close:** not adopted.
10. **Rubber band:** only on the portfolio's lanyard badge; everywhere else overscroll stays native.

Reduced motion keeps fades only (Adequate removes those too, see its block).

### Portfolio

- **Lightbox:** the screenshot grows from the clicked card in 240ms `cubic-bezier(.16,1,.3,1)`, the backdrop fades over the same time, the close button settles 60ms later, and it closes back into the card in 170ms `cubic-bezier(.4,0,.2,1)`. Reduced motion: a 160ms fade in and 120ms fade out. It opens at once on the picture the card already shows, and the 1920px file replaces it in the same frame when it arrives (Dec 25, 2026).
- **Navigation**: the nav pill slides like the sliding selection above, and the mobile menu fades.
- **Press:** main buttons and the contact board keys drop into their shadow. Everything else that can be pressed (icon buttons, links, chips, menu, dock, screenshots) dims to opacity .8 at once, with no scaling, so shared rule 2 still holds. Same under reduced motion (Dec 22, 2026).
- **Lanyard badge (Dec 7, 2026):** the hero ID badge hangs from the header rule on a green strap. It is the one place where physics is allowed (the "no bounce" rule covers interface feedback, not this toy; Alan asked for it). A position-based simulation: the strap is a chain of points that stretches like elastic and goes slack, the badge is a rigid body hanging from the clip and rotates about it, and the header rule is a ceiling it bounces off. Where you grab it and how you throw it decide what happens; nothing is scripted. A tap or Enter/Space flips it like a real card: a spin about its long axis that settles with barely any overshoot, shading the face as it turns. As it swings, the card tilts strongly in 3D like the reference (yaws up to 62° against its sideways speed, pitches up to 48° with its speed, eased, 650px perspective) and casts a soft blurred shadow on the wall behind it, offset down-right from a top-left light, which falls further away and narrows with the tilt and turn (Dec 7, from the reference). The strap is soft and springy (Alan, Dec 7: compared with the reference his felt too resistant): it follows the pointer about 1:1 to roughly 40% of the screen height, then stiffens gradually, and snaps back with a few bounces; this applies under reduced motion too. A tap never moves the badge; the physics starts only once the pointer drags 6px (Alan: a tap shook it too much). Arrow keys push it. It moves only while someone plays with it. Reduced motion: dragging and the 3D flip both still run (actions the person starts; Alan has Reduce Motion on and wants the turn, Dec 7).
- **Typewriter word (Dec 7, 2026, Alan's call):** the headline is complete on first paint, then the highlighted word is deleted and retyped in a loop (decisions, forecasts, budgets, insights; 75ms a letter, 1.9s hold). Its width is reserved so nothing reflows; screen readers get the static headline; it idles while the hero is off screen. A pause button at the end of the kicker row stops it (WCAG 2.2.2, motion over 5 seconds). **Reduce Motion (Alan, Jan 2, 2027, replacing the Dec 7 exception):** the headline is whole and still from first paint: no deleting or typing, no caret, no pause button. Switching the setting on mid-word drops the timer and restores the full headline at once; switching it off resumes.
- **Bottom dock (phones, ≤820px):** a floating pill (Home, Work, Experience, About; Alan dropped Contact Dec 7) with 44px targets. One yellow pill follows the scroll: it rests on an item while you read its part of the page and glides to the next (ease-in-out) over the last 35% of a screen before that section reaches the 45% spy line, so it moves at the reader's own pace. Skills and Education keep Experience lit; Contact keeps About lit. Being scroll-driven (like the badge drag), it also runs under reduced motion. aria-current still follows the real section; hover outlines only on hover-capable devices.
- **Project preview loops (Dec 7, 2026):** each live project's browser frame holds a muted WebM screen recording (`assets/video/<app>-<theme>.webm`, 960x600, 11-16 s, made with the anonymous Demo League for Adequate). It loads only when first played, plays whenever 60% of the frame is in view (every device, also under Reduce Motion, Alan's call Dec 7, like the typewriter and board) and fades in over 200ms on top of the still screenshot. A round play/pause button in the frame's bar always works and keeps the visitor's choice. A card scrolled past before its recording ever played stops the download; one that has played keeps its place (Dec 25, 2026). Re-record when the apps change, the same way as the thumbnails.
- **Project screenshots (Dec 25, 2026):** only the current theme's file is downloaded, 1200px wide on the card (`<app>-<theme>-1200.webp`) and 1920px when enlarged. A theme switch keeps the old picture up until the new one is ready. When a thumbnail changes, regenerate its 1200px copy (WebP quality 90) and bump `?v=` on both.
- **Backtest explorer (Dec 7, 2026):** chip switch (All, By position, By season; "By week" until Dec 23, 2026) with the sliding pill; bars grow 240ms on first view and on switch; Reduce Motion: no growth or slide. Figures come from one backtest report (Dec 23, 2026: 2,107 forecasts from 2023 and 2026 through Week 15, seasons not used for tuning); update them together, with the hero figure and the résumé.
- **Never:** staggered card reveals, scroll-triggered animations, parallax, except exactly what the next section allows.

### Motion experiment (Jan 2, 2027)

A narrow exception Alan asked for on Jan 2, 2027 ("restrained, approved motion experiment"), after a reel that named seven techniques. It is an experiment in a draft PR until he approves it; if he drops it, delete this section and the "Motion experiment" block at the end of `assets/style.css`. Every earlier decision stays: dark-first neo-brutal blocks, full-width Archivo 900, hard shadows, solid accents, no gradients or glass, and all approved interactions (badge, typewriter, nav and dock, previews, lightbox, charts, contact board, theme).

What is allowed, and nothing beyond it:

- **Section titles (scroll, once each).** While a section title is still below the screen, a solid slab in that section's accent lies over it; as it scrolls in, the slab draws back to its right edge (`transform: scaleX`, inside its own box). Selected Work is the one editorial reveal, 320ms, and its number rises 6px beside it; the other five titles take 220ms. One element per section: cards, lists and body copy never reveal, and nothing staggers. The script covers only titles that are off screen after the page has loaded, so a title in view, a reload at a saved position, an address with a hash and Back never show a covered title or replay it.
- **Depth plate (parallax, decorative only).** Behind the two project screenshots the accent block that was the frame's hard shadow is its own layer and drifts 6px (5 to 11px offset, 8px at rest as before) while the card crosses the screen, tied to the scroll position by CSS (`animation-timeline: view()`), with no script and no scroll listener. The picture, text and button never move. Where the browser lacks scroll timelines the frame keeps its plain shadow.
- **Who gets them:** mouse or trackpad (`hover: hover` and `pointer: fine`), the plate also only from 961px wide. Never on touch screens, under Reduce Motion, in print or without scripts (the plate needs none but follows the same media rules). Utility pages (Privacy, 404) stay static.
- **Case-study viewer.** The enlarged screenshot also shows the project's name and tagline (read from its card), its Live demo link, a step to the other project (arrows, or the left and right keys) and a Screenshot / Recording switch that plays the card's own screen recording at full size, muted, with the browser's controls. A pointer step slides the new picture 14px (shared rule 4); a key press doesn't. The screenshot stays up, with a "Loading the recording" status line, until the recording has a frame to show. It tries the card's encodings in the card's order (MP4, then WebM); if all fail, Screenshot is selected again and the status says so, and choosing Recording tries again. A step or a close cancels a recording that is still loading. Closing unloads the recording and returns focus to the card that opened it. Only existing public screenshots and recordings.
- **Interrupted lightbox.** Closed while still growing, it turns round from where it is on screen and the way back is proportionally shorter. It never jumps to full size first.
- **Charts.** After a pointer press on a backtest split the new rows rise 4px and fade in together over 160ms beside the existing bar growth; going back to Total, the variance bridge's bars grow from their own starting edge over 240ms, as the product bars already did. Labels, axes and figures are in place from the first frame; nothing counts up. A key press adds no new motion, and a quick second press cancels the run it interrupts.
- **Shortcut arrows.** On hover the arrow of a project shortcut or journey link moves 2px the way the link goes (100ms).
- **Left out on purpose:** page transitions between the site's pages, any new motion on the hero (typewriter and badge are enough), cursor followers or a custom cursor, scroll hijacking, card or list cascades, new looping animation, and any scroll motion on phones.
- **Tokens:** `--ease-out`, `--ease-exit`, `--dur-hover` 100, `--dur-select` 140, `--dur-slide` 180, `--dur-panel` 220, `--dur-editorial` 320 (used once).
- **Check:** `node tools/motion-check.mjs` (about three minutes): no-script page, reveals, plate, chart figures and ARIA, viewer and interruption, the approved interactions, keyboard and history, utility pages, sideways scroll and layout shift at 320, 390, 430, 768, 1440 and 1920 in both themes.

## UI checklist exceptions

Rules in the pinned Vercel guidelines that this site deliberately does not follow. `/ui-lint` drops findings these cover.

- **Title Case for headings and buttons:** not followed. Section titles are uppercase display type; buttons and body copy use sentence case.
- **Page rubber-band suppression (`overscroll-behavior: none` on `<html>`):** not followed; page overscroll stays native (motion standard). `overscroll-behavior: contain` inside drawers, sheets and modals is followed.
- **Key handlers on interactive elements:** native `<button>`, `<a>` and form controls already have them; the rule applies to custom controls only.
- **Second person, avoid first person:** not followed. The page speaks as Alan ("Let's talk.").
- **Design-system rules from other brands** (no all-caps headlines, no pill buttons): not followed; they describe those brands, and both are part of this site's identity.

## Design workflow

Every UI change follows these six steps (Alan, Dec 7, 2026). Each piece is read only at its own step, so nothing loads globally.

1. **Direction.** This file is the brief. For a new kind of problem, read one or two matching sections of a relevant system in [Awesome Design MD](https://github.com/VoltAgent/awesome-design-md) (from a clone; never copy a file into this repo), decide, and record the rule here with a date. Borrow principles, never another product's look.
2. **Visual reference.** When Alan sends a screenshot of something he likes, write down five things before coding: its **text**; its **type** (size and weight relationships, line height, tracking, display vs body contrast); its **spacing** (gaps, padding, gutters, rhythm between blocks); its **components** (size, radius, fill vs outline, borders, shadows, icons, hover and press); and its **colour logic** (background, surfaces, accent, text tiers, borders). Map each to an existing token, and name any new token it would need before adding one.
3. **Standards.** This file for the look; `CLAUDE.md` for product rules that must not be undone.
4. **Implement.** Use the tokens and the motion standard below. Preserve every feature, calculation, figure, data source and image.
5. **Review.** Run `/ui-lint <changed files>` (the pinned Vercel Web Interface Guidelines, `.claude/skills/ui-lint`) and drop findings the exceptions below cover.
6. **Verify.** Serve the folder locally, then capture the changed pages before and after at 1440, 1024, 768, 390 and 375 wide in both themes and attach the pairs to the PR. Check no sideways scroll at 375, names wrap between words, touch targets of at least 44px on coarse pointers, visible focus, and contrast. A change that adds or alters motion also gets the 4× CPU timing and reduced-motion check. Re-run only what failed while fixing, and reuse a result when no file changed.

   Before/after command (no new dependencies; uses the Playwright already installed):

   ```bash
   git worktree add /tmp/before origin/main
   node tools/visual-check.mjs --before /tmp/before --after . --pages /,/privacy.html
   git worktree remove /tmp/before
   ```

   It prints which views changed and any sideways scroll at phone widths or console errors, and writes `visual-check/report.html` with before/after pairs. Keep `visual-check/` out of commits.

   For a motion change, also run `node tools/motion-check.mjs` (Jan 2, 2027).

   For a layout or navigation change, also run `node tools/layout-check.mjs` (about a minute): both themes at 320, 375, 414,
   768, 1024, 1280, 1440 and 1920 for sideways scroll and cut-off text, plus project actions, card balance, the resume and
   contact path, touch areas, keyboard focus and the phone menu (Dec 29, 2026).

   For a change to loading, images, video or scripts, also run `node tools/perf-check.mjs` (what is downloaded and when, theme switch, enlarge, previews, focus return, reduced motion, cached second visit) and, with the same worktree, `node tools/perf-bench.mjs --before /tmp/before --after . --profile mobile --runs 5` (then `--profile desktop`), with nothing else running. For intentional performance improvements, define the affected metric and a meaningful target before benchmarking; report the median, spread and browser/network conditions for both builds. Overlapping ranges mean the measured change may be noise, not that an otherwise useful and regression-free fix must be rejected. Repeat comparable runs when uncertain, report inconclusive evidence honestly, and investigate reproducible material regressions before release. The functional regression checks must still pass. `node tools/perf-bench.mjs --cold-warm` compares a first visit with a cached second one: page load, then the first preview. After changing a check, run `node tools/perf-check-broken.mjs`: each check has to fail on a copy of the site broken in the way it guards against (Dec 26, 2026).
- **Contact board and About headline (Dec 7, from a retro device-style contact page Alan liked, redrawn in this style):** Contact is a device panel: a screen (Orlando time via Intl, status, or location; tap it to cycle three colour skins), pin and clock keys and a vertical fader that pick the screen channel, a round Work key, a decorative speaker grille, big Email and Resume blocks with mono captions, and LinkedIn / GitHub / email / top keys. Channel changes play a ~0.6s canvas screen glitch (offset slices, chunky pixels out and back in, slices settle; Alan liked the reference's); a fourth channel shows a dotted AM monogram. While on screen it cycles every 2.1s (Dec 23, 2026) with a pause key on the screen (WCAG 2.2.2) and runs under reduced motion like the typewriter. Keys press down 3px on :active (off under reduced motion). The About statement highlights "how things work" in yellow and boxes "better" in a tilted green block; the Experience title carries the pink ring. No phone number anywhere; the email is the one on the public résumé.

## Concept 3: analyst workbench (Jan 2, 2027; one of three directions, draft only)

Same tokens, type, copy and facts. What differs from Concept 1:

- **Hero as a bench.** A flat dot-grid mat behind the hero and Selected Work. On desktop the badge is the signature
  object on the left (288px), the copy beside it; the three hero facts are label cards set slightly askew.
- **Badge material.** The card has thickness (faces 3px proud of a core), a matte grain and one light band that slides
  as it turns; with a mouse it leans toward the pointer. Not on touch, not under Reduce Motion. This is the only lit
  object on the site and the only gradient this concept adds; the flat rule for the interface stands.
- **Selected Work as a stack of case files.** One project open in front, two coloured plates behind, the three
  shortcuts as its tabs (each names its outcome and status). Order is fixed: Adequate, Draft Assistant, Financial
  Analytics. Arrow keys, Home and End move between tabs; a pointer press brings the file forward over 220ms, a key
  press and Reduce Motion move nothing. Any link to a project, and the address hash, opens that file first.
- **Flat index always there.** The Stack / List switch shows all three projects as the plain list and is kept for the
  visit. Without scripts and in print the page is that list: the switch never shows and the shortcuts are plain links.
- **Career route.** In About the journey's line fills as the section crosses the screen (mouse only, scroll-linked CSS).
- Phone and tablet first screen: as Concept 1 (headline and qualifications lead, compact badge), badge on the left from 700px.

Checks: `node tools/motion-check.mjs` (groups `concept`, `first`, `noscript` cover the stack). `layout-check` and
`perf-check` were written for the flat page and run in the List view; `DECK=stack` runs them on the stack.
