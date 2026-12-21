# Plan: dark mode

The intent is in `intent.md`, next to this plan. The brand skill already sets dark mode's surfaces: a `#04232E` page, black panels and cards, Sea Mist text, and Sea Green and Marigold lightened when used as text. This change adds no dependencies. The switch uses Radix's Switch, which is part of the `radix-ui` package already installed, and the contrast maths is a few lines of our own code.

## Files that change

**The mode and the switch**

- `frontend/index.html`: a short blocking script in `<head>` reads the saved choice. For dark, it sets `data-theme="dark"` and `color-scheme: dark` on `<html>` before anything is drawn. The script holds no colours, so they all stay in the tokens.
- `frontend/src/lib/theme.ts` (new) handles the saved choice:
  - It's stored in `localStorage` under `accountable-theme`. A missing or unknown value means light.
  - `setTheme` saves the choice and sets `data-theme` on `<html>`.
  - `useTheme` reads it through `useSyncExternalStore`, so it needs no context and no effect.
  - The attribute sits on `<html>` so that the dialogs, menus, tooltips and toasts Radix renders outside the app follow the mode too.
- `frontend/src/components/AppShell/ThemeSwitch.tsx` (new), `Sidebar.tsx` and `AppShell.module.css`: a switch labelled "Dark mode" at the foot of the sidebar. The sidebar becomes a flex column so the switch can sit at the bottom.

**Tokens**

- `frontend/src/styles/tokens.css`:
  - Tokens that do two jobs are split by role, keeping today's light values:
    - `--ink` is text, but it's also the colour of some surfaces: the hero, the selected filter and stage, toasts, the skip link and the dark button. Those surfaces move to `--hero`, and to `--inverse` with `--on-inverse` for its text.
    - Text on Sea Green moves to `--on-primary`, which is Midnight in both modes.
    - `--raspberry-strong` is a fill with white text and also red text on white. The text use moves to `--danger-text`.
    - Links move from `--cerulean-strong` to `--link`.
  - The colours written directly in component CSS become tokens: the hover colours of the primary and Delete buttons, table rows and nav links, and the pipeline's add button, drop gap and drop outline. So does the toast's close-button hover.
  - A `:root[data-theme='dark']` block gives a dark value to every colour token that needs one. It also sets the dropdown carets in Sea Mist, shadows and the backdrop based on black, and `color-scheme: dark`, which makes the browser's own date pickers, dropdown lists and scrollbars dark.
- `frontend/src/styles/global.css`: the skip link goes on `--inverse`, and links use `--link`.
- Component CSS that uses a split token or a colour written directly: `Button.module.css`, `Toasts.module.css`, `FilterButtons.module.css`, `DataTable/DataTable.module.css`, `Layout.module.css`, `features/dashboard/Dashboard.module.css`, `features/deals/StageControl.module.css`, `features/activities/Activity.module.css` and `features/pipeline/Pipeline.module.css`, plus any others the search in Phase 1 finds.

**Charts**

- `features/dashboard/RevenueChart.tsx` and `DealsWonChart.tsx`: Recharts gets its colours as `var(--token)`, so the SVG repaints when the mode changes. Today it gets values read once and cached.
- `frontend/src/lib/tokens.ts` and its test are deleted, because nothing reads a token's value any more.

**Tests**

- New: `frontend/src/lib/theme.test.ts`, `lib/contrast.ts`, `lib/contrast.test.ts` and `styles/tokens.test.ts`.
- New: `e2e/theme.spec.ts`.
- Changed: `components/AppShell/AppShell.test.tsx`, `e2e/accessibility.spec.ts`, and `e2e/support/fixtures.ts`, which gets a helper that opens a page in dark mode.

**Docs**

- `docs/spec.md`:
  - Take dark mode out of "Not included".
  - GEN-3: "in light and dark mode".
  - New requirements: GEN-6 (dark mode, light by default, remembered in the browser and applied before the page is drawn) and NAV-4 (the switch).
  - A11Y-3 applies in both modes.
  - "Styling" and "Colour": the role tokens and each colour's dark value.
  - "Layout": the switch in the sidebar.
  - "Accessibility design": the focus ring in dark mode.
  - "Testing": axe in both modes, and the token tests.
  - Decision 26: where the choice is kept and how it's applied before drawing.
  - Decision 27: charts take their colours as `var()`.
  - The repository layout and "Later".
- `docs/STATUS.md`: dark mode marked done, with the test counts.
- `docs/changes/dark-mode/`: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.

## Order of work

Each phase ends with `npm run check:quick` passing.

**Phase 1: tokens by role, with light mode unchanged**

1. Before changing anything, take full-page light screenshots with a throwaway Playwright run kept in the scratchpad, not committed. Use the sample data at 1280 px, and cover every page, a form dialog, a delete dialog, a card menu, a toast, the search and the chart tables.
2. Split the tokens that do two jobs, and move every colour written in component CSS into a token, with the same value.
3. Charts take `var(--token)`. Delete `lib/tokens.ts`.
4. Add the test that no CSS file apart from `tokens.css` holds a colour.
5. Compare with step 1's screenshots: every pixel should be the same.

**Phase 2: the switch and the saved choice**

1. `lib/theme.ts` and its tests.
2. The script in `index.html` that applies the choice before the page is drawn.
3. The switch at the foot of the sidebar, and its tests. There are no dark values yet, so turning it on changes nothing you can see apart from the switch itself.

**Phase 3: dark values**

1. `lib/contrast.ts` and the token contrast test, with its list of colour pairs.
2. The dark block in `tokens.css`, tuned until the test passes:
   - The page is `#04232E`, panels and cards are `#000000`, and text is Sea Mist `#CDD8DB`. Muted text is a lighter grey-teal.
   - The hero stays Midnight. That makes it the one raised surface between the dark page and the black panels, and its on-dark tokens keep their values.
   - Sea Green, Marigold and Coral used as text are lightened, as the brand says. Links and the focus ring use a lighter Cerulean.
   - The tints become deep versions of each stage colour, with Sea Mist text. They're used for badges, follow-up dates and the board's columns.
   - `--inverse` becomes Sea Mist with Midnight text, so a selected filter, a toast and the skip link still stand out.
3. Stop and show you screenshots of the dashboard and the pipeline in dark mode, so we agree on the look before it goes through every screen.

**Phase 4: every screen in dark mode, checked by hand**

Check every page and state in dark mode:

- the tables, record pages and timelines
- forms showing their errors, and the delete dialogs
- the search, the card menus, and a card while it's dragged
- toasts, the "can't reach the server" banner and the page error
- loading skeletons, empty states, and chart tooltips and tables

Fix what looks wrong in `tokens.css`, never with an override in component CSS.

**Phase 5: end-to-end tests**

`e2e/theme.spec.ts`, then the existing axe checks, run in both modes.

**Phase 6: finishing**

1. Save the four screenshots in `docs/changes/dark-mode/`.
2. Run Phase 1's comparison again: in light mode, only the foot of the sidebar should differ.
3. Update `docs/spec.md` and `docs/STATUS.md`.
4. Check by hand in Chrome, Edge, Firefox and Safari, including the browsers' own controls and the charts, and listen to the switch with a screen reader.
5. `npm run check`.
6. Then the review and Deploy, as `AGENTS.md` describes, including `docs/IMPROVE.md`.

## Risks

1. **Tokens that do two jobs.** `--ink` is both text and the colour of several surfaces. If it simply turned Sea Mist, white text would end up on Sea Mist, and Sea Mist on Sea Green in the primary button. Phase 1 splits these tokens before any dark value exists, and the screenshot comparison proves light mode didn't move.
2. **Charts that keep their light colours.** `token()` reads a colour once and caches it, so the charts would stay light after a toggle. Passing `var()` fixes that. All four browsers read `var()` in SVG attributes, and Phase 6's check by hand confirms it. If one doesn't, the fallback is to read the tokens again for each mode and redraw the chart when `useTheme` changes.
3. **A flash of light mode on load.** In dev, which is what users run, Vite injects the CSS from JavaScript, so the page has no styles until `main.tsx` runs. The script in `index.html` sets `color-scheme: dark`, so the browser's own background is dark from the first frame. The brand's dark page follows once the styles load. An end-to-end test holds back `main.tsx` to prove it.
4. **Light mode changing by accident.** Moving colours into tokens could shift one. Phase 1 compares light screenshots before and after, and Phase 6 does it again.
5. **Black panels on a dark page.** Shadows don't show on black, so panels stand out by colour alone. The brand asks for that, and the dark teal page makes it work. The screenshot review in Phase 3 is the place to change course.
6. **Stage colours on dark tints.** The markers keep the brand colours, while the columns, badges and follow-up dates get new deep tints. The contrast test checks the text on every tint and the markers on the panel. Each stage still has its name, so colour is never the only signal (A11Y-4).
7. **Browser storage blocked.** If the browser blocks site data, reading or writing `localStorage` throws. The app then starts in light mode, the switch still works for that visit, and a message says the choice can't be remembered because the browser blocks site data. That way no error goes unnoticed (STANDARDS 8). The script in `index.html` checks for the same case, so it never throws.
8. **Longer test runs.** Running the axe checks in both modes adds about a minute to the end-to-end tests.

## Proof

**Unit tests (Vitest)**

- `lib/theme.test.ts`:
  - It starts in light mode when nothing is saved, and when the saved value isn't light or dark.
  - It starts in dark mode when dark is saved.
  - Turning dark mode on saves it and sets `data-theme="dark"` on `<html>`. Turning it off saves light and removes the attribute.
  - A component that uses `useTheme` updates when the mode changes.
  - With storage blocked, it starts in light mode, the switch still works, and the message says the choice can't be remembered.
- `components/AppShell/AppShell.test.tsx`:
  - The sidebar has a switch labelled "Dark mode" below the page links, off by default.
  - Clicking it, or pressing Space on it, turns dark mode on and the switch reads as on. Doing it again turns it off.
  - It starts on when dark was saved.
- `lib/contrast.test.ts`: white on black is 21:1, Midnight on white is 12.08:1 and `--ink-muted` on white is 5.15:1, as the spec says.
- `styles/tokens.test.ts`:
  - In dark mode, every text pair meets 4.5:1:
    - ink and muted ink on the page and the panels
    - links, and the text shades of Sea Green, Marigold and Coral
    - the danger text
    - text on each tint and pipeline column
    - white on the strong fills
    - `--on-inverse` on `--inverse`, and `--on-primary` on Sea Green
    - the hero's text
  - In dark mode, field outlines, icons and chart marks meet 3:1 (criterion 5):
    - `--neutral-mark` on the panel and the page
    - the revenue line on the hero
    - the deals won bars and the stage markers on the panel
    - the toast's icons on `--inverse`
    - the focus ring on the page, the panels and the hero
  - In light mode, the same text pairs pass, so today's values are guarded too.
  - Every colour token set to a colour value in light mode has a dark value, or is on a short list of tokens that are the same in both modes, such as `--hero`, `--on-strong` and `--on-primary`. A forgotten token fails the test.
  - No CSS file apart from `tokens.css` holds a colour as hex, `rgb()` or `hsl()`.
- Every existing unit test still passes, including `RevenueChart` and `DealsWonChart`.

**End-to-end tests (Playwright)**

- `e2e/theme.spec.ts`:
  - A new browser starts in light mode, with the switch off.
  - Turning the switch on makes every section dark: the dashboard, the pipeline, deals, contacts, organizations and a record page, moving between them through the sidebar. The switch stays on throughout.
  - Dark mode is remembered after a reload, and light mode is too after it's turned off and the page reloaded (criterion 2).
  - A dark page is dark before the app's script runs: with `main.tsx` held back, `<html>` already has `data-theme="dark"` and `color-scheme: dark`.
  - A dialog, a toast, a card menu and the revenue chart use the dark colours. Their computed colours are compared with the dark tokens.
  - After `npm run seed` and a reload, the page is still dark.
  - A second browser context starts in light mode, because each browser keeps its own choice.
- `e2e/accessibility.spec.ts`: three existing tests run in both modes (criterion 4):
  - "axe finds no WCAG AA problems on any page"
  - "axe finds no problems in the dialogs, the search, the tables of the charts, or the board with a card menu open"
  - "the focus is visible on every control"
- Every other end-to-end test still passes, unchanged, in light mode.

**The rest**

- Light mode unchanged: Phase 1's throwaway screenshot comparison, run again in Phase 6.
- Criterion 3: the four screenshots in `docs/changes/dark-mode/`.
- Checked by hand in Chrome, Edge, Firefox and Safari, and with a screen reader on the switch.
- Criterion 1: `npm run check` passes.
