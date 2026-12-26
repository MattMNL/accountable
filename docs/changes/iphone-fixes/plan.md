# Plan: iphone-fixes

## How

**1. Dialogs and the keyboard.** Safari lays its keyboard over the page and doesn't change the page's height, so a dialog as tall as the screen has its buttons underneath. The browser does say which part can be seen (`window.visualViewport`). A small function, `followVisibleArea`, keeps that part's top and height in two CSS variables while a dialog is open. On a phone the dialog fills that part, and on a tablet it's centred in it and no taller. Without a keyboard that part is the whole window, so nothing changes.

Safari 27.3 can also shrink the whole page by itself, with `interactive-widget=resizes-content` in `index.html`: I tried it on the simulator. I'd leave that out. Older versions don't have it, and on a turned iPad the page would get so low that it changes to the phone's layout as soon as the keyboard opens.

**2. The page that moves.** Safari doesn't give a tapped button the focus, so `useReturnFocus` finds nothing to go back to and gives the focus to the page's main part, which scrolls to it. It will give the focus without scrolling.

**3 to 5. Large text.** One new step in the CSS, below 320 px wide, which only a phone with large text reaches: a detail's name above its value, a stage's name above its amount, "Mark done" under the text without an indent, smaller figures that stay on one line, fewer months under the chart, and the activity types one under another.

**6.** `.log:focus-visible` has no outline. **7.** The hover rules, 27 in 12 files, go inside `@media (hover: hover)`. **8.** A new text, "Closed <date>", in the three catalogues, chosen by the deal's stage. **9.** Edit, Delete and Done get the entry's own text as their description (`aria-describedby`), so no new text is needed. **10.** The dot gets an empty text for a screen reader. **11.** `autoComplete="off"` on a deal's name. **12.** The cards' dates use the size of the numbers.

## Files

| Part | Files, in `frontend/src/` |
|---|---|
| 1, 2 | `components/visibleArea.ts` (new), `Dialog.tsx`, `Dialog.module.css`, `useReturnFocus.ts` |
| 3 | `components/Layout.module.css` |
| 4 | `features/dashboard/Dashboard.module.css`, and the revenue chart's months |
| 5, 6 | `features/activities/Activity.module.css` |
| 7 | the 12 CSS files with a hover rule |
| 8 | `features/contacts/ContactPage.tsx`, `features/organizations/OrganizationPage.tsx`, `locales/` |
| 9 | `features/activities/TimelineEntry.tsx` |
| 10, 11, 12 | `components/Layout.module.css`, `features/deals/DealForm.tsx`, `components/DataTable/RecordCards.tsx` |

Spec: `tables.md` (forms), `screen-sizes.md` (195 px, hover), `accessibility.md` (the ring, the timeline's descriptions), `general.md` (linked deals), `visual-design.md` (links in the text's colour), `harness.md` (the tests).

## Order of work

1. The spec.
2. Numbers 1 and 2, then `ios-check` on the forms.
3. Numbers 3 to 5.
4. Numbers 6 to 12.
5. Screenshots compared with `main`, `ios-check` in full, `ui-check`, and `npm run check`.

## Risks

1. **The dialog jumps while the keyboard slides in.** Safari reports the new height late, and sometimes in steps. If it shows, the change of height gets a short animation, except with reduced motion.
2. **A pinch zoom also changes the part that can be seen.** The hook then leaves the dialog alone.
3. **A computer with a touch screen** has both. `hover: hover` goes by the main pointer, so hover colours stay there.
4. **The step below 320 px changes something at 320 px.** The screenshots are compared at 320 px too.
5. **Dutch and Spanish are longer** at 195 px. The new tests run in all three languages.

## What turned out differently

- **A turned iPhone leaves too little room for criterion 1.** With its keyboard open, Safari shows a strip about as tall as one field. The buttons stayed on top of the field being typed in, so there the field has the strip, and the buttons come after the last field until the keyboard closes.
- **Safari also scrolls the page behind a form** when a low field gets the keyboard, and leaves it there (number 2). The form now puts the page straight back.
- **At 200% text Safari's `scale` is 2 without any pinching** (risk 2), so the first version did nothing there. Whether someone has zoomed in is now told by the width that can be seen.
- **A card's menu ran off the screen at 200%.** It opens under or above its button there.
- **`autocomplete="off"` doesn't stop Safari** from offering a person's name (number 11). It only stops when the field's id also has the word "search" in it, so `Field` has an `autoFill="off"` that does both.
- **A dropdown's choice can't be on two lines**, so at 195 px a long one ends in "…". Its opened list shows it in full.

## Proof

**Tests**, each seen to fail first:

- *Unit:* `followVisibleArea` follows the visible part, leaves a zoomed page alone, and stops listening when the dialog closes.
- *Unit:* the focus goes back without scrolling. "Closed" for a won or lost deal and "Closes" for an open one, on both pages. Edit, Delete and Done are described by their own entry.
- *End to end:* at 195 px wide, in three languages, the dashboard, a deal, a contact and an organization don't scroll sideways, no text runs out of its box or lies over other text, and no amount is on two lines.
- *End to end:* on a touch screen, a tapped button has its normal colour again. After "Log activity" the form has no ring, and the next press on Tab shows one on its first field.

**By the agent**

- *Criteria 1 and 2:* `ios-check` on every form, on both devices, upright and turned.
- *Criteria 3 and 4:* `ios-check` in full, with text at 200%.
- *Criterion 5:* screenshots of `main` and of this branch compared pixel for pixel, at the three layouts and at 320 px, in light and dark mode, in three languages. Then `ui-check`.
- The full `npm run check`, and CI on the branch.

**By you:** nothing, unless `ios-check` can't check something. VoiceOver reading the timeline's buttons (number 9) by ear is the one thing it can't. It can wait until after the merge.
