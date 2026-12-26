# Pipeline

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Rules in detail

- **Detail 7. Where a card lands.** A card goes to the top of its column when it gets there any way other than by dragging, for example when it's added in that column or its stage is changed in a form.
- **Detail 8. No filter on the board.** Each column scrolls on its own, or with the page on a phone, and the top bar's search finds a deal.

## Requirements

- **PIPE-1** The board has six columns, New, Qualified, Proposal, Negotiation, Won and Lost, each with its deals as cards. A phone shows one of them at a time (PIPE-8).
- **PIPE-2** The open columns show every open deal at that stage. The Won and Lost columns show only the deals whose close date is in the last 30 days, including today. All the others are still in the Deals table.
- **PIPE-3** Dragging a card to another column changes the deal's stage (BR-1). Dragging it within a column changes its place. A card can be dropped anywhere in a column, and it stays there after a refresh. By touch, a card is dragged by pressing and holding it first (Decision 40). A phone has no dragging.
- **PIPE-4** Cards can also be moved without dragging, with the keyboard or with their menu:
  - On the board, Space picks a card up, the arrow keys move it, Space drops it and Escape cancels.
  - Up and down move it within its column, and left and right to the same place in the next column, or below its last card, or into it when it's empty. The card goes where the key says, whatever the window's height, not to whatever happens to be nearest.
  - Each card's menu has "Move up", "Move down", "Move to top" and "Move to bottom", for its place in its stage, and a "Move to" list of the other stages. Both work by mouse, touch and keyboard, in every layout. Moves that would change nothing are left out, such as "Move up" on the top card.
  - A screen reader hears where the card is at each step.
- **PIPE-5** Each column can add a new deal that starts at that stage, at the top of the column.
- **PIPE-6** The board shows the total value, the count and the expected revenue of all open deals. Each open column shows the same three figures for its own deals, and Won and Lost show their count and total value.
  - Expected revenue is the sum of each deal's value times its probability.
  - The figures change the moment a card is dropped, before the server replies.
  - If saving the move fails, the card goes back to where it was and an error message says so.
- **PIPE-7** A card shows:
  - the deal's name, its organization and its value
  - its close date
  - its main contact, if it has one, on two lines when the name doesn't fit beside the date
  - its probability, if it was set by hand
  - a Late badge, if it's late

  Opening a card opens the deal's page.
- **PIPE-8** On a phone the pipeline shows one stage at a time, with everything its column has.
  - Six buttons, one for each stage with its marker and count, choose the stage. It opens on New.
  - The stage is kept in the address, as `?stage=proposal`, and replaced as you choose, so a refresh and coming back from a deal keep it (NAV-3).
  - A card moved to another stage leaves the list, and the counts change at once. Once that's saved, a message says where it went, such as "Moved Northwind renewal to Proposal". The focus goes to the next card, or to "Add deal" when none is left.

- **PERF-3** A moved card and its totals update at once, without waiting for the server.

## Frontend

- **Pipeline:** the board renders every card, and a phone renders the cards of the stage it shows. At a realistic scale that's a few hundred open deals plus 30 days of closed ones, so it doesn't need virtualizing. The large test data checks this (PERF-1).

## Decisions

- **Decision 1. Dropping a card last in a column.** The move endpoint takes `{stage, before_id, after_id}`. If `before_id` is set, the card goes just before that card. If only `after_id` is set, it goes just after that card. If neither is set, it goes to the top.
- **Decision 16. Rounding expected revenue.** Python and TypeScript both work it out as (the sum of value × probability + 50) ÷ 100, rounded down. Python's `round` rounds halves to even and JavaScript's `Math.round` rounds them up, so without one formula the server's totals and the board's instant totals could differ by $1.
- **Decision 18. What a pipeline card is made of.** The card itself is a plain container. The deal's name is a link and also the card's drag handle: Enter follows the link to the deal, and Space picks the card up. The keyboard sensor's activator accepts only Space, and only on that link. The ⋯ button sits beside the link rather than inside it, so no control is nested in another, which axe reports as an error. A mouse can start a drag anywhere on the card, after 5 px; Decision 40 covers touch. After a drop, the copy of the card that glides into place lets the pointer through, so the card can be picked up again at once. The whole card shows the focus ring when its link has the focus.
- **Decision 40. Moving cards by touch.** On a tablet, and on a touch screen as wide as a computer's, a finger both scrolls the board and drags its cards. So a drag starts after a finger has held a card still for 250 ms, and a finger that moves sooner scrolls.
  - dnd-kit's mouse and touch sensors are used in place of its pointer sensor, which can't treat the two differently.
  - Safari's own preview of a link, and selecting text, are turned off on the cards, because a hold brings them up.
  - By touch, a card's menu opens when the finger lifts, so a swipe that starts on its button scrolls.
  - Holding is only a shortcut: the menu makes every move with taps (PIPE-4, A11Y-7).
  - A phone draws one stage without dnd-kit, so its cards don't say they can be picked up. The keyboard uses the menu there.

## Screens

- **Pipeline.**
  - A header with "Open deals and the last 30 days" in Instrument Serif, above "Pipeline". On the right are the board totals as three labelled figures, Open value, Open deals and Expected revenue, then the "Add deal" button.
  - Six columns 264 px wide, each filling the window's height and scrolling on its own. The board scrolls sideways when they don't fit, as on a tablet and at 1280 px.
  - Each column is a panel tinted with its stage's colour, and Won and Lost use `--column-closed`. Text on a column is always Midnight, because `--ink-muted` falls below 4.5:1 on some of the tints.
  - Each column's header has its marker, name, count, total value and expected revenue, and an "Add deal" text button. Won and Lost say "Closed in the last 30 days".
  - Each card is white. Its value comes first, then the deal's name and organization, a Late pill or a "35% probability" chip where they apply, and a footer with the main contact's initials and name and the close date.
  - While a card is dragged it lifts with a shadow, a gap shows where it will land, and the column under it is highlighted.
  - Each card has a menu (⋯) with Open, Edit, a group named after its stage, such as "In Proposal", with the moves within it, a "Move to" group listing the other stages with their markers, and "Delete deal" in `--raspberry-strong`. The menu isn't modal, so the board isn't restyled when it closes. It's never taller than the window, and scrolls when it doesn't fit. On a phone it opens beside its button, where it can use the window's whole height, or with text at 200% under or above it, because there's no room beside it.
  - On a phone:
    - The header has the same lines and figures, and the figures wrap when they don't fit side by side. Its "Add deal" button is left out, because the stage's own does the same.
    - The stage buttons are in two rows of three, or one row when the phone is turned, and with text at 200% three rows of two. Each has its marker and count above its name, and the chosen one is in `--inverse`, like a table's filter.
    - The stage below is a panel across the full width, tinted with its colour, with the column's header and cards. The page scrolls, not the panel.

## Accessibility design

- **Pipeline:**
  - The deal's name on each card is a link and the card's drag handle (Decision 18): Enter opens the deal, and Space picks the card up.
  - dnd-kit's keyboard sensor starts on Space only, so that Enter isn't taken. The arrow keys then move between columns and places, Space drops and Escape cancels.
  - Announcements read like this: "Picked up Northwind renewal. Proposal, position 3 of 12."
  - The card menu is a second way to make every move, for anyone who finds it easier and for touch. After a move within the stage, the card's link keeps the focus and, once it's saved, a message says its place, such as "Moved Northwind renewal to 2 of 12 in Proposal".
  - A phone's stage buttons are a group called "Stage", with the chosen one pressed. A screen reader hears each one's name and count, such as "Proposal, 12 deals".
