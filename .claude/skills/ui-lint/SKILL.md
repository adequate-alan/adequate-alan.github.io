---
name: ui-lint
description: Check changed UI files against the pinned Vercel Web Interface Guidelines, report terse file:line findings, and list the rendered UI pass. Run only when asked, as /ui-lint <files>.
disable-model-invocation: true
argument-hint: <file-or-pattern>
---

# UI lint

A code-level checklist pass for step 5 of the design workflow in `DESIGN.md`. It reads code, not the rendered page, so it complements the browser checks and never replaces them.

1. Read `references/command.md`: the Vercel Web Interface Guidelines, copied unchanged from `vercel-labs/web-interface-guidelines` at commit `434b7f91364665f2f733b310ec54809bf8f37937` (SHA-256 `d246b026f4f29b5823a9cc857f9edf3d2507002e055e32040cadeaf3b38e0234`, MIT, license beside it). Never fetch rules from the network.
2. Read only the files in `$ARGUMENTS`. With no argument, use the UI files changed on this branch: `git diff --name-only origin/main...HEAD`.
3. Check them against every rule, then drop any finding that the "UI checklist exceptions" section of `DESIGN.md` covers.
4. Output the guidelines' terse `file:line` format, grouped by file. Report only; change nothing unless asked.

## Rendered UI pass

A second pass on the rendered page (from the 18-point audit, Dec 22, 2026). Check 320, 390 and 1440px in light and dark and
report each item as Pass, Partial, Fail, N/A or Unverified. `DESIGN.md` wins where the two differ.

1. **Spacing:** component gaps use 4/8/12/16/24/32, with 32 above and 12 below a subsection heading. Fix real
   inconsistencies only; the 64 and 88px section rhythm, pill padding, the badge and the contact board keep their values.
2. **Cards** share radius, border, padding and shadow tokens and keep their colour blocks. Only clickable cards move on hover.
3. **Icons** come from the SVG set at 12, 16, 20 or 24px. No emoji or typed symbols as controls. The contact board keys and
   the icon beside a heading scale with their own container.
4. **Long names:** put a 40-character name in every list. Two lines at most in data rows, controls stay put, and the full
   name stays reachable. Authored titles wrap in full instead of being cut.
5. **Titles:** one line at 320px where possible, never by shrinking or clipping type. Exceptions: "Selected Work" as it is,
   full-sentence headlines, proper names.
6. **Press:** every control answers within 100ms. Main buttons and board keys drop into their shadow; everything else dims to
   opacity .8. Add disabled and loading states where they can occur.
7. **Touch areas** are 44px. If a form is added, its inputs are 16px and stay visible with the keyboard open.
8. **Text** sits on a solid colour or a darkened photo and meets AA. Meaning survives grayscale.
9. **Images** in one list share a crop and never stretch. Check the failed-image state.
10. **The browser bar colour** follows the chosen theme. Timestamps are readable; résumé and project dates are not reworded.
11. **No sideways scroll and no console errors** at any width, and every existing feature still works.
12. **Real devices:** list what needs one. Emulation never counts as a real-device pass.

To update the rules: fetch a newer `command.md` from that repo at a named commit, compare it with this copy, and update the commit and hash above in the same PR.
