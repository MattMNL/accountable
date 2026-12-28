# Tables and forms

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Rules in detail

- **Detail 18. Duplicates.** No two contacts can have the same email, no two organizations the same name, and no two products the same name, ignoring capitals. An archived product still counts (detail 30). If you try to save a duplicate, the app refuses and names the record that already has it.

## Requirements

These apply to the Organizations, Contacts, Deals and Products tables. On a phone and a tablet their rows are cards (TBL-7).

- **TBL-1** A search box filters the rows as you type. It matches any text column shown, ignoring capitals, in the words on the page, such as "Offerte" for a stage in Dutch.
- **TBL-2** Clicking a column heading sorts by it, and clicking again reverses the order. The heading shows which way the column is sorted. Cards are sorted with "Sort by" (TBL-7).
- **TBL-3** An Add button opens a form for a new record. When it's saved, the new record appears in the table.
- **TBL-4** Each row or card has Edit, which opens the same form filled in, and Delete (DEL-1). Products have Archive or Restore in place of Delete (PROD-5). Clicking a record's name opens its page.
- **TBL-5** The table says how many rows it shows out of how many, such as "Showing 12 of 3,000 contacts".
- **TBL-6** Forms check what you enter before saving and say in words what to fix, next to the field, in the words of Decision 4. The server checks again and has the final say. A form on a record's page belongs to that record: when the address changes to another record, such as with the browser's Back button or a duplicate's link (detail 18), the form closes without saving.
- **TBL-7** On a phone and a tablet, each row is a card. It has the record's name, every other column's value under its own label, and the row's buttons (TBL-4). A "Sort by" list of the columns, with a button for the direction, takes the place of the headings. The search, the filter, the count and the address work as they do for the table.

## Decisions

- **Decision 4. Error messages.** Each message has a code, its English words and a text in each catalogue. The server's checks answer with the code and the English words, and a type error gets the field's own message. The frontend's form checks (`lib/forms.ts` and each form's `schema.ts`) use the same codes. The page shows the text in the chosen language (Decision 43), and an error already under a field changes with it. In English:

  | Field | Message |
  |---|---|
  | A required name | "Enter a name." For contacts, "Enter a first name." |
  | Text that's too long | "Use 120 characters or fewer." (60 for contact names, phone numbers and the tax label, 500 for a product's description and the company's address, 10 for a number prefix, 5,000 for notes and an activity's description) |
  | An organization name in use | "Another organization already has this name: {name}." (409) |
  | A product name in use | "Another product already has this name: {name}." When that one is archived: "An archived product already has this name: {name}. Restore it, or use another name." (409) |
  | Website | "Enter a web address like company.com." |
  | Email | "Enter an email like name@company.com." |
  | An email in use | "Another contact already uses this email: {name}." (409) |
  | A deal's organization | "Choose an organization." |
  | A deal's value | "Enter a whole number of dollars from $0 to $100,000,000." |
  | A product's unit price | "Enter a price from $0.00 to $1,000,000.00, such as $49.50." |
  | Probability | "Enter a whole percentage from 0 to 100." On Won or Lost: "Won and Lost have a fixed probability." |
  | Close date, follow-up date | "Enter a date." |
  | Main contact | "Choose a contact at {organization}." |
  | An activity's description | "Enter a description." |
  | When an activity happened | "Enter a date and time." |
  | Industry, status, stage, type | "Choose one from the list." |
  | Tax rate | "Enter a percentage from 0 to 100, with up to three decimal places, such as 8.875." In Dutch and Spanish the example is 8,875. |
  | Payment terms | "Enter a whole number of days from 0 to 365." |
  | Quote prefix, invoice prefix | "Use only the letters A to Z, digits and hyphens, such as QT-." |

- **Decision 11. Table state in the address.** Each table's search, sort and filter live in the query string, replaced as you type, so a refresh and the Back button keep them (NAV-3). The table and the cards use the same ones, so changing layout keeps them too (GEN-7). Sorts and filters are kept by ID, such as `?filter=proposal`, so a link gives everyone the same rows. A search is kept as it was typed, so a link that searches for a translated word, such as "Offerte", finds nothing for someone reading in another language.
- **Decision 39. The cards are a list, and only those in view are drawn.** A table restyled as cards stops being a table to some screen readers, so the cards are a list of their own: each has the name as a heading and a link, and its fields as a description list.
  - Both come from the same column definitions and the same sorted and searched rows, so they can't disagree.
  - The cards scroll with the page, not in a panel of their own, which is awkward by touch. TanStack Virtual draws only the cards in view and measures each one, because long text makes some taller. Each card says its place and how many there are, such as 12 of 3,000, since a screen reader can't count the ones that aren't drawn.
  - Two columns read across, so the second card is to the right of the first.

## Screens

- **Tables.**
  - A header with the title and the count.
  - A toolbar with the search box, the status filter on Contacts and Products or the stage filter on Deals as a row of buttons with counts, and the Add button on the right.
  - The table sits in a panel with headings that stay in view.
  - Names, organizations, job titles, emails, phone numbers, websites, industries, descriptions and "Added by" wrap onto a second line, within the 44 px row. Text too long for two lines ends in an ellipsis, and a tooltip gives all of it when the pointer rests on it or its link has the keyboard focus.
  - Edit and Delete, or Archive or Restore, are icon buttons on every row, always visible in muted ink, each with a name for screen readers and a tooltip.
- **Cards** (TBL-7).
  - Each card is a white panel, black in dark mode. The name comes first, in semibold, as the link to its page. Then come the other columns in the table's order, each with its label in muted ink, in two columns when the card is wide enough. A stage has its marker, a status its pill and a late deal its Late pill, as in the table. A field with no value is left out.
  - Text wraps for as long as it needs and is never cut off.
  - Edit and Delete, or Archive or Restore, are at the foot, as buttons with those words. A screen reader hears the record's name too, such as "Edit Halcyon Bank".
  - On a tablet the toolbar is the table's, with the Add button beside the search box and "Sort by" on the filter's line, or under it when they don't fit.
  - On a phone the Add button is beside the title, or under it when they don't fit. The search box comes next, across the full width. Under it the filter is a dropdown called "Stage" or "Status", beside "Sort by", because Deals' eight buttons would fill half a small screen. Each choice shows its count, such as "Open (24)".
  - The direction button says "Ascending" or "Descending", with an arrow. Choosing another column keeps the direction. On an upright phone that's too narrow for all three, the button goes under the two dropdowns.
  - The count line, such as "Showing 12 of 60 deals", is above the cards.
- **Forms.** New and edited records open in a dialog. The company's settings are a form on a page of their own ([settings.md](settings.md)). On a phone a dialog's form fills the screen, with its fields in one column and its buttons in view at the bottom. On a tablet or a computer, the buttons stay in view when the window is too low for the whole form.
  - While the on-screen keyboard is open, on a phone or a tablet, the dialog keeps to the part of the screen above it, so its buttons and the field you're typing in stay in view. A field that's partly behind the buttons comes into view whole as soon as you tap it. On a turned phone the keyboard leaves room for the field only, so there the buttons come after the last field until it closes.
  - Labels are always visible, and required fields are marked "Required".
  - Errors appear under the field, and saving moves the focus to the first one, with its label, the field and its message in view. Where there's no room for all three, the message comes first.
  - The primary button names the action: "Add contact" or "Save".
  - Dropdowns draw their own caret, a chevron in `--ink` (`--ink-muted` when disabled), 12 px in from the right edge like a date field's calendar icon, so it looks the same in every browser. With a forced-colours theme, such as Windows' contrast themes, the browser's own caret comes back.

## Accessibility design

- **Tables:** real `<table>` markup. Sortable headings are buttons with `aria-sort`, and the search box and filter have labels.
- **Cards:** a list named after the page, such as "Contacts" (Decision 39). "Sort by" is a native dropdown, and a screen reader hears the count line again when a search or a filter changes it.
