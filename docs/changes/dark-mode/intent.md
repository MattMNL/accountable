# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section. The toggle is a switch labelled "Dark mode" at the foot of the sidebar, below the page links.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- The choice is kept in the browser, not the database, and applied before the page is drawn, so a dark page never flashes light first. Each browser keeps its own choice, and `npm run seed` doesn't reset it.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md (A11Y-3), and so do the field outlines, icons and chart marks.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
4. Every existing axe check (every page, the dialogs, the search, the chart tables and the card menu) also runs in dark mode and passes.
5. A test checks the dark tokens against the 3:1 rule for field outlines, icons and chart marks, because axe only measures text.
