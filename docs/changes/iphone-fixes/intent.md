# Intent: iphone-fixes

## Why

`ios-check` went through the app in Safari on a simulated iPhone and iPad for the first time (Dec 25), and found faults that Chrome doesn't show. Adding a deal on a phone is the worst: the keyboard covers the two buttons at the bottom.

This change fixes what it found. There's nothing new in it.

## What gets fixed

**Dialogs and the keyboard, on the iPhone and the iPad**

1. The keyboard covers Cancel and the save button in every form that opens in a dialog. The spec says that on a phone they're always in view. On the iPhone, the page behind also shows below the dialog.
2. After a dialog or the search closes, the page has moved down by 68 points.

**A phone with its text at 200%**, which leaves the page 195 px wide

3. A record's details run down the page one character per line.
4. On the dashboard, the funnel's amounts print over the stage names, amounts break in two, "Mark done" runs off the screen, the months under the revenue chart run together, and the page scrolls sideways.
5. In the activity form, the icons of the four types vanish and "Meeting" runs out of its button.

**Smaller ones**

6. After a tap on "Log activity", Safari draws the focus ring around the whole form.
7. A button keeps its hover colour after a tap, so it looks pressed.
8. A won or lost deal on a contact's or an organization's page says "Closes" with a past date. The pipeline says "Closed".
9. In the timeline, a screen reader hears "Edit this call" for every call, without which one.
10. A screen reader reads the dot before an organization's name as part of the link.
11. Safari offers to fill in a person's name for a deal's name.
12. Dates on the record cards are larger than the amounts beside them.

## Success criteria

1. With the keyboard open, both buttons of each dialog can be seen and tapped, on the iPhone and the iPad, upright and turned. *(Changed while building: a turned iPhone leaves room for one field only, so there the buttons can be seen once the keyboard closes. See "What turned out differently" in the plan.)*
2. Opening and closing a dialog or the search leaves the page where it was.
3. On a page 195 px wide, no page scrolls sideways apart from the pipeline board, no text lies over other text or runs out of its box, and no amount is split over two lines.
4. Numbers 6 to 12 no longer happen, in the three languages where there's text in it.
5. On a computer, and on a phone and a tablet with normal text and no keyboard, the pages look as they did, apart from numbers 8 and 12.

## What stays as it is

- **Links on the record cards and in the lists are in the text's colour, not the link colour.** The computer's tables look the same, so changing it would be a new design for all of them. The spec doesn't mention it yet, and will.
- **Six stage buttons in two rows on a turned iPhone.** The page changes to one row at 760 px, and there it has about 749. Nothing is cut off.
- **The ring around the description after saving an activity.** The focus goes there on purpose, so you can go on typing. Safari opens the keyboard only after a tap.

## Choices to check

1. **Text at 200%.** An earlier change left a few chart values past the edge at this size, because WCAG asks for 320 px and this is 195 px. I'd fix it now, because it's more than a few values, and people who need large text can't read a deal.
2. **The ring around the form** goes for everyone, also with a keyboard, because the form itself isn't something you can press. The first press on Tab shows the ring on its first field.
