# Phone, tablet and desktop

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

Accountable has the same pages, data and actions on a phone, a tablet and a computer, laid out to suit each. This file says which layout a window gets and what the layouts share. What each part looks like in each layout is in its own area's file.

## Requirements

- **GEN-3** It works in current Chrome, Edge, Firefox and Safari, on phones, tablets and computers, in light and dark mode, in windows from 320 pixels wide, upright or turned sideways. Everything it shows and does on a computer, it also shows and does on a phone and a tablet. Nothing scrolls sideways except the pipeline board, on a tablet and a computer, and the tab bar on a phone too narrow for its six names (NAV-1).
- **GEN-7** Turning the device, or changing the window's size, keeps what you were doing: the page, a table's search, sort and filter, an open form and what's typed in it.

## The three layouts

- **Phone:** a window under 768 px wide, or one under 1280 px wide and under 500 px tall, so a phone keeps its layout when it's turned. Where a rule is only for a phone held upright, it's for a window under 500 px wide, which a turned phone never is. Where a rule is only for large text, it's for a window under 320 px wide, which only a phone with its text enlarged gives.
- **Tablet:** a window from 768 to 1279 px wide, and at least 500 px tall.
- **Desktop:** a window 1280 px wide or more.

| | Phone | Tablet | Desktop |
|---|---|---|---|
| Navigation ([general.md](general.md)) | a tab bar at the bottom | a narrow rail on the left | a sidebar |
| Deals, Contacts, Organizations and Products ([tables.md](tables.md)) | cards in one column | cards in two columns | a table |
| Pipeline ([pipeline.md](pipeline.md)) | one stage at a time | the board | the board |
| Dashboard ([dashboard.md](dashboard.md)) | panels in one column | panels in one column | panels side by side |
| Record pages ([general.md](general.md)) | one column | Details and the linked records side by side, above the timeline | two columns, with the timeline on the right |
| Settings ([settings.md](settings.md)) | panels in one column, with one field to a row | panels in one column | panels in one column |
| Forms ([tables.md](tables.md)) | fill the screen | a dialog | a dialog |

The window decides, whatever the device:

- A narrow window on a computer, or a page that's zoomed in, gets the tablet's or the phone's layout. A 1280 px window zoomed to 400% is 320 px wide to the page, so it gets the phone's, which meets WCAG's rule on reflow (1.4.10).
- With wider text spacing (WCAG 1.4.12), text wraps rather than being cut off, down to 320 px wide. On a computer a table's text can still end in an ellipsis, and its tooltip gives all of it.
- A phone set to show text at 200% gives the page about 195 px, less than WCAG asks for (320 px), and everything can still be read there. What's side by side goes one under another, such as a record's details and the funnel's figures, and an amount stays on one line. Only a dropdown's choice and the hint in a search box can be too long for their field. They then end in "…", and the dropdown's opened list shows its choices in full. The tab bar scrolls sideways, as on any phone too narrow for it, so every page can still be reached.
- An iPad mini held upright is 744 px wide, so it gets the phone's layout. The largest iPads turned sideways are wider than 1280 px, so they get the desktop's, which works by touch too (Decision 40).

## What the layouts share

- **Order:** the parts of a page come in the same order in every layout, for the eye, the keyboard and a screen reader. The navigation comes first on the page, wherever it's drawn.
- **Height:** a page that fills the window follows the browser's own bars as they slide in and out.
- **Edges:** nothing sits under a phone's notch, its rounded corners or its home bar.
- **Zoom:** pinching to zoom is never blocked. Text in fields is 16 px on a phone and a tablet, because Safari on an iPhone zooms the page in when a field's text is smaller.
- **The on-screen keyboard:** Safari lays it over the page without making the page shorter, so an open form follows the part of the window that can be seen (`window.visualViewport`, in `components/visibleArea.ts`). Zooming in by pinching also changes that part, and then the form stays as it is, until the window itself changes size, as when a phone is turned. Zooming is told by the width that can be seen, because with text at 200% Safari gives the page a `scale` of 2 without any pinching. Safari also scrolls the page behind a form to bring a low field above the keyboard, and the form puts it straight back. The form brings the field in use into view when that part changes size, and when another field takes the focus, because the keyboard then stays as it is.
  - For a form on the page itself, such as the Settings page or "Log activity", a phone's tab bar goes away while the keyboard is open and comes back when it closes. Safari can otherwise let the bar float above the keyboard, over the fields. The keyboard counts as open when what can be seen is less than three quarters of the window's height, for its width, so neither Safari's own bars nor pinching hides the tab bar.
- **Date fields** are as wide as the other fields. On an iPhone and an iPad they give up Safari's own look for that, because it makes them wider than the form.
- **Touch** (A11Y-7):
  - A swipe only scrolls. Nothing needs a swipe, a hold or a second finger.
  - A button acts when the finger lifts, so sliding off it first cancels the press.
  - Whatever a hover shows can also be opened with a tap, or is written on the page.
  - Hover colours are only for a pointer that can hover, such as a mouse. Without that, a button would keep its hover colour after a tap and look pressed. `styles/hover.test.ts` checks that every hover rule says so.

## Decisions

- **Decision 38. How the layout is chosen.** CSS media queries lay out the page. `lib/screen.ts` has the same sizes in code, for the few places that draw something different: the cards or the table, one stage or the board, and the charts' labels. Its `useScreen`, and `useIsUprightPhone` and `useIsLargeText` for the charts, listen to the browser through `useSyncExternalStore`, with no context or effect.
  - Desktop is the starting point. The smaller layouts add rules to it, and code that can't tell the size draws the desktop.
  - A media query can't read a CSS variable, so the sizes are written out where they're used. `styles/breakpoints.test.ts` checks that every size in a media query is one of those above, and the same as in `lib/screen.ts`.
  - Where what matters is the room a part has, not the window, it uses a container query, as the stage control does (Decision 9).
  - Forms, dialogs and search boxes sit outside the parts that are swapped, so changing the layout never clears them (GEN-7).
