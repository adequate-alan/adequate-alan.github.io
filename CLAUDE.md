# Portfolio site

Plain HTML, CSS and JavaScript, no build step. Live at https://adequate-alan.github.io/. Read `DESIGN.md` before any UI
change: it wins on look, content rules and motion, and its six-step design workflow still applies.

- **Release:** work on a branch and open a draft PR. Merge only after Alan approves that specific release and its checks
  pass, never push straight to `main`, and check the live site before calling it shipped.
- **Content:** real facts only. Mark gaps as `[NEED: ...]` in the PR, never on the live page. Label simulated data. No phone
  number. Don't replace the public résumé PDF as part of other work.
- **Reuse** the tokens and the card, button and icon patterns in `assets/style.css`. Don't add one-off values where a token
  fits.
- **Text** is left-aligned. Center only short empty or success messages and drawn objects (the badge, the contact screen).
- **Section titles** fit one line at 320px where they can; shorten the words, never shrink or clip the type. Full-sentence
  headlines and proper names may wrap. **"Selected Work" keeps its wording and styling, two lines on phones included**
  (Alan, Dec 22, 2026).
- **Labels** are one or two words where the meaning survives.
- **UI, copy or motion work:** use the `design-engineering` skill (`.claude/skills/design-engineering/SKILL.md`) while planning
  and reviewing. `DESIGN.md` still wins.
- **Before a UI PR:** run `/ui-lint` on the changed files, then its rendered UI pass, and attach before and after screenshots.
- **Claims:** say exactly what was run. Emulated phones are not real devices; list what still needs one.
