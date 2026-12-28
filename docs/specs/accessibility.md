# Accessibility

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

The pipeline's, the tables' and the charts' accessibility design are in [pipeline.md](pipeline.md), [tables.md](tables.md) and [dashboard.md](dashboard.md).

## Requirements

- **A11Y-1** Everything can be done with the keyboard, including moving pipeline cards. A "Skip to content" link comes first.
- **A11Y-2** Keyboard focus is always visible, and never hidden behind the tab bar or anything else that stays in place. The one exception is the "Log activity" form itself (see Focus, below).
- **A11Y-3** Text meets WCAG AA contrast: 4.5:1, or 3:1 for large text. Field outlines, icons and chart marks that you need to see meet 3:1, or the same information is also given in text. Both hold in light and dark mode.
- **A11Y-4** Colour is never the only way something is shown. Late, overdue, stage and status always have a word or an icon too.
- **A11Y-5** Dialogs keep the focus inside them, close with Escape and return the focus to where it was.
- **A11Y-6** Every chart has a short text summary and can be shown as a table.
- **A11Y-7** Nothing depends on hovering, dragging, swiping or holding. Whatever they do can also be done with a tap or a click, and with the keyboard.
- **A11Y-8** The app meets WCAG 2.2 at level AA in every layout, in light and dark mode.

## Decisions

- **Decision 12. Accessibility checks** use `@axe-core/playwright` in the end-to-end tests, as well as the checks by hand. Each axe check first waits for the animations that end, such as a dialog fading in, so that it measures the page as people read it; endless ones, such as a skeleton's pulse, keep running. The checks that depend on colour (axe on the pages, the sign-in screen, and the dialogs, search, user menu, chart tables and card menu, and the visible focus) run in light and dark mode. axe runs at a phone's, a tablet's and a computer's size. Its WCAG 2.2 AA rules include the 24 px targets. It can't judge everything WCAG asks, so the rest is checked by hand ("By hand" in [harness.md](harness.md)).

## Accessibility design

- **Focus:** a 2 px ring in `--cerulean-strong` with a 2 px gap, which has at least 3:1 against white and the page. On a Midnight surface it's Sea Green. In dark mode it's a lighter Cerulean, `#5BBDE0` (7.63:1 on the page, 9.80:1 on black), stays Sea Green on the hero, and is the page's colour on Sea Mist surfaces such as a toast (11.24:1). The "Log activity" form shows no ring when its link gives it the focus, because the form itself can't be pressed: the next press on Tab goes to its first field, which shows one.
- **After a dialog or the search closes,** the focus goes back to what opened it. Safari gives a tapped button no focus, so there it goes to the page's main part, without scrolling the page.
- **A timeline's Edit, Delete and Done** have the same names on each entry, so each is described by its entry's text. On the dashboard, "Mark done" is described by its follow-up's.
- **The dot between the facts under a record's name** is only for the eye. A screen reader leaves it out of the link beside it.
- **Language:** the page says which language it's in, and changes that with the choice ([language.md](language.md)).
- **Motion:** with "reduce motion" turned on, there are no animations except the drag itself.
- **Full dates:** a time such as "2 hours ago" or "Dec 15, 3:30 PM" is a button that shows its full date, "Tuesday, December 15, 2026 at 3:30 PM", on hover, a tap or keyboard focus. Escape or a tap elsewhere closes it. The full date is always the button's description, so a screen reader reads it without opening anything.
- **Text that's cut off:** only the desktop's tables cut long text off, after two lines. Its tooltip needs a pointer or the keyboard, so on a touch screen that wide, the record's page is where all of it shows.
- **Time limits:** an error message stays until it's closed, so nobody has to read it in time (WCAG 2.2.1). A message that something was saved goes by itself, because the page shows the change too.
- **Fixed parts:** the page scrolls a control that takes the focus clear of the tab bar, and messages that would cover it move to the other side of the screen (WCAG 2.4.11). Where the tab bar scrolls sideways, it brings the tab that takes the focus fully into view, with its ring. Each tab fits in the bar whole, so no name needs scrolling to be read.
