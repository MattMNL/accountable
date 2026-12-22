# Plan: mobile friendly responsive design

The backend doesn't change and there are no new dependencies. There are three layouts:

- **Phone:** under 768 px wide, or under 500 px tall and under 1280 px wide, so a phone keeps its layout when turned.
- **Tablet:** 768 to 1279 px wide, which is your iPad Air (820 × 1180) both upright and turned. A narrow rail with icons and labels replaces the sidebar, tables become cards in two columns, the dashboard's panels stack, and the pipeline keeps its board, which scrolls sideways.
- **Desktop:** 1280 px and wider, as today, apart from three changes: a card's menu can also move it within its stage, a tap shows a full date, and an error message stays until it's closed. The largest iPads get this layout when turned sideways, so it has to work by touch too.

## Files that change

Paths are in `frontend/src/` unless they say otherwise. Unit tests sit beside the files they test.

- **Shared:** new `lib/screen.ts` (which layout applies) and `styles/breakpoints.test.ts`; `styles/tokens.css`, `styles/global.css`, `frontend/index.html`
- **Navigation:** `components/AppShell/` (`AppShell.module.css`, `Sidebar.tsx`, `TopBar.tsx`), `features/search/GlobalSearch.tsx` and its CSS, `features/auth/SignInPage.module.css`, `components/Toasts.tsx` and its CSS, `components/Menu.module.css`
- **Tables:** new `components/DataTable/RecordCards.tsx` and `SortBy.tsx`; `DataTable.tsx`, `components/FilterButtons.tsx` (a dropdown on phones) and its CSS, the CSS of `Layout` and `SearchBox`, `components/Skeleton.tsx`, and the three table pages, for where the Add button goes
- **Pipeline:** new `features/pipeline/StageBoard.tsx` (one stage at a time) and `useMenuMoves.ts` (moves by menu, shared by both boards); `Board.tsx`, `Column.tsx`, `CardMenu.tsx`, `PipelinePage.tsx`, `moves.ts`, `types.ts`, `Pipeline.module.css`
- **Dashboard:** `Dashboard.module.css`, `RevenueChart.tsx`, `DealsWonChart.tsx`, `Funnel.tsx`, `PipelineBullets.tsx`, `RecentActivity.tsx`
- **Record pages and forms:** new `components/FullDateTip.tsx`; `components/DateText.tsx`, `features/deals/StageControl.module.css`, `features/activities/Activity.module.css`, and the CSS of `Dialog`, `Form`, `Field`, `PageHeader` and `Panel`
- **End-to-end tests:** new `e2e/support/screens.ts`, `e2e/phone.spec.ts` and `e2e/tablet.spec.ts`; `layout`, `accessibility`, `pipeline` and `perf.spec.ts`
- **Spec, already updated:** `docs/spec.md`, a new area file, `docs/specs/screen-sizes.md`, and 14 other area files. GEN-3 is rewritten and moves to the new file, "a layout for phones" leaves "Not included", and new IDs are GEN-7, TBL-7, PIPE-8, A11Y-7, A11Y-8 and Decisions 38 to 40.
- **Other documents:** `docs/STANDARDS.md` (the breakpoints), `docs/STATUS.md`, `.claude/agents/ui-check.md` (phone and tablet sizes too), and eight screenshots in this folder

## Order of work

Phase 1 comes first and phase 7 last. The spec already describes the result, so each phase follows it, corrects it where the build shows it's wrong, and ends with `npm run check:quick` passing.

1. **Foundation.** The three layouts in CSS and in `useScreen`, room for the notch and home bar, and heights that follow the phone's address bar.
2. **Navigation.** The same links become a bottom tab bar on phones and a rail on tablets. The top bar keeps the search and the user menu. The search gets a Close button. Messages appear above the tab bar, and errors stay until they're closed, on every screen.
3. **Tables.** Cards with every field that has a value, "Edit" and "Delete" in words, and "Sort by" with a direction button. On phones the filter is a dropdown beside it, because Deals' eight buttons would fill half a small screen. The page itself scrolls, drawing only the cards in view.
4. **Pipeline.**
   - First, for every width: "Move up", "Move down", "Move to top" and "Move to bottom" in the card's menu.
   - Then phones: stage buttons with counts, and one stage below them. The stage is kept in the address, so a refresh and Back keep it.
   - Last, touch screens at tablet and desktop widths: press and hold to drag a card, so a swipe still scrolls.
5. **Dashboard.** Panels in one column on tablets and phones. The figures are two by two, or one under another on an upright phone, where "$1,234,567" is wider than half the screen. Upright phones also get fewer month labels on the charts, and phones get the funnel's names and values above its bars.
6. **Record pages, forms and dates.** One column on phones, with a "Log activity" link at the top. Forms fill the phone's screen, with 16 px text in fields. A tap, a hover or the keyboard shows a full date.
7. **Proof.** Everything under "Proof", then the screenshots and `docs/STATUS.md`.

## Risks

- **Your iPhone and iPad can't open the local app.** It answers only to `localhost` (Decision 21), and `npm run dev` uses the team's real data. In phase 7 a temporary forwarder on your Mac passes them through to `npm run dev:local`, so they show sample data only. It's never committed, Decision 21 stays as it is, and it runs only during the check, on your own Wi-Fi, because anyone on that network could open the app with the test user's password.
- **Desktop changes by accident.** Desktop is the default and only smaller screens add rules, so today's tests at 1280 and 1440 px must still pass.
- **Turning the device loses typed text.** Forms and search boxes stay outside the parts that swap between layouts, and a test turns the screen halfway through a form.
- **Touch and scrolling clash on the board.** A card's menu opens as soon as a finger lands, so a swipe can open it by mistake. On touch it will open on a tap. Holding a card on an iPhone can also bring up Safari's link preview, which has to be turned off.
- **A moved card leaves the stage on screen.** On phones a message says where it went, and the focus goes to the next card.
- **Slow card lists.** Cards differ in height, unlike the 44 px rows. The speed test also runs at phone width with the large data set (PERF-1).
- **"Organizations" barely fits in a tab at 320 px.** Tabs are as wide as their labels need, and a test checks that none is cut off.
- **Chrome isn't Safari.** The address bar, the on-screen keyboard and zooming into fields only show on your iPhone and iPad, so the check on them can't be skipped.
- **axe finds only part of WCAG's problems.** The rest is on the list by hand.
- **WCAG AA now covers the desktop in full.** Until now the spec promised only parts of it, so the checks may find older problems, which are fixed in this change.
- **An error that stays can cover the page.** It sits above the tab bar, can always be closed, and the same error doesn't pile up.
- **Some devices can't be checked by hand.** You have no Android phone, and your iPad never gets the desktop layout, so touch there is only tested in Chrome.
- **The full test run gets longer.** The phone tests do each action once, rather than repeating every test at every width.

## Proof

**Unit tests (Vitest)**

- `screen.test.ts`: each width and height gives the right layout, including a turned phone, and it changes while the page is open
- `breakpoints.test.ts`: every `@media` size in the CSS is one of the agreed ones
- `AppShell.test.tsx`: one set of five links, with the open page marked
- `GlobalSearch.test.tsx`: the Close button closes the search and gives the focus back
- `RecordCards.test.tsx`: each field has its label, empty ones are left out, and Edit and Delete name their record
- `SortBy.test.tsx`: choosing a field or a direction sorts the cards, and the address keeps it
- `FilterButtons.test.tsx`: buttons on a tablet and a computer, a dropdown on a phone, with the same counts
- `Toasts.test.tsx`: an error stays until it's closed, newer messages don't push it out, and a saved message still goes by itself
- `moves.test.ts`: up, down, top and bottom, and nothing sent when the card is already there
- `CardMenu.test.tsx`: the moves that don't apply are left out, and on touch the menu opens on a tap
- `StageBoard.test.tsx`: one stage shows, the counts are right, and a moved card leaves with the focus on the next one
- `FullDateTip.test.tsx`: opens by tap, hover and keyboard, and closes with Escape

**End-to-end tests (Playwright, Chrome)**, with touch on, at 320 × 568, 390 × 844, 844 × 390, 768 × 1024, 820 × 1180 and 1180 × 820, and at 1280 × 800 as today

- `layout.spec.ts`: on every page, nothing scrolls sideways but the tablet and desktop board, no text is cut off, and nothing sits under the tab bar. It also takes the screenshots.
- `phone.spec.ts`, by tapping only:
  - sign in, visit all five pages, search, change the theme and sign out
  - add, edit, sort, filter, search and delete a record
  - change a card's stage and its place, and find both after a refresh
  - log an activity and mark a follow-up done
  - turn the phone halfway through a form and keep what was typed
- `tablet.spec.ts`: the rail, the cards in two columns, press and hold to drag a card, and a swipe that scrolls without moving one, the last two also at a large iPad's 1366 × 1024
- `pipeline.spec.ts`: the four new moves at desktop width, by mouse and by keyboard
- `accessibility.spec.ts`: axe on every page, dialog and menu at phone and tablet widths in light and dark mode, targets of at least 24 px, and the focus never hidden behind a bar
- `perf.spec.ts`: each card list and the phone's pipeline with the large data set

The backend needs no new tests: `test_stage_rules.py` already covers a move within a stage.

**By hand**

- On your iPhone and your iPad Air, in Safari, upright and turned: sign in, move a card, log a call, add a deal with the keyboard open, and try both themes. On the iPad, also press and hold to drag a card.
- VoiceOver on the iPhone: the tab bar, the cards and moving a card. Text at 200% and the page at 400% zoom.
- Edge, Firefox and Safari at the three layouts, then ui-check at each size.
- Screenshots saved in this folder, showing sample data only: the dashboard and the pipeline, on phone and tablet, in light and dark mode.
- The full `npm run check` passes.
