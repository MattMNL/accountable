# Tables and forms

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Rules in detail

- **Detail 18. Duplicates.** No two contacts can have the same email, and no two organizations the same name, ignoring capitals. If you try to save a duplicate, the app refuses and names the record that already has it.

## Requirements

These apply to the Organizations, Contacts and Deals tables.

- **TBL-1** A search box filters the rows as you type. It matches any text column shown, ignoring capitals.
- **TBL-2** Clicking a column heading sorts by it, and clicking again reverses the order. The heading shows which way the column is sorted.
- **TBL-3** An Add button opens a form for a new record. When it's saved, the new record appears in the table.
- **TBL-4** Each row has Edit, which opens the same form filled in, and Delete (DEL-1). Clicking a record's name opens its page.
- **TBL-5** The table says how many rows it shows out of how many, such as "Showing 12 of 3,000 contacts".
- **TBL-6** Forms check what you enter before saving and say in words what to fix, next to the field, in the words of Decision 4. The server checks again and has the final say.

## Decisions

- **Decision 4. Error messages.** Pydantic validators raise `ValueError` with the words the user sees. A handler for `RequestValidationError` turns each error into `{"errors": {field: message}}`, strips Pydantic's "Value error, " prefix, and gives type errors the field's own message. The frontend's form checks (`lib/forms.ts` and each feature's `schema.ts`) use the same words:

  | Field | Message |
  |---|---|
  | A required name | "Enter a name." For contacts, "Enter a first name." |
  | Text that's too long | "Use 120 characters or fewer." (60 for contact names, 5,000 for notes and descriptions) |
  | An organization name in use | "Another organization already has this name: {name}." (409) |
  | Website | "Enter a web address like company.com." |
  | Email | "Enter an email like name@company.com." |
  | An email in use | "Another contact already uses this email: {name}." (409) |
  | A deal's organization | "Choose an organization." |
  | A deal's value | "Enter a whole number of dollars from $0 to $100,000,000." |
  | Probability | "Enter a whole percentage from 0 to 100." On Won or Lost: "Won and Lost have a fixed probability." |
  | Close date, follow-up date | "Enter a date." |
  | Main contact | "Choose a contact at {organization}." |
  | An activity's description | "Enter a description." |
  | When an activity happened | "Enter a date and time." |
  | Industry, status, stage, type | "Choose one from the list." |

- **Decision 11. Table state in the address.** Each table's search, sort and filter live in the query string, replaced as you type, so a refresh and the Back button keep them (NAV-3).

## Screens

- **Tables.**
  - A header with the title and the count.
  - A toolbar with the search box, the status filter on Contacts or the stage filter on Deals as a row of buttons with counts, and the Add button on the right.
  - The table sits in a panel with headings that stay in view.
  - Names, organizations, job titles, emails, websites, industries and "Added by" wrap onto a second line, within the 44 px row. Text too long for two lines ends in an ellipsis, and a tooltip gives all of it when the pointer rests on it or its link has the keyboard focus.
  - Edit and Delete are icon buttons on every row, always visible in muted ink, each with a name for screen readers and a tooltip.
- **Forms.** New and edited records open in a dialog.
  - Labels are always visible, and required fields are marked "Required".
  - Errors appear under the field, and saving moves the focus to the first one.
  - The primary button names the action: "Add contact" or "Save".
  - Dropdowns draw their own caret, a chevron in `--ink` (`--ink-muted` when disabled), 12 px in from the right edge like a date field's calendar icon, so it looks the same in every browser. With a forced-colours theme, such as Windows' contrast themes, the browser's own caret comes back.

## Accessibility design

- **Tables:** real `<table>` markup. Sortable headings are buttons with `aria-sort`, and the search box and filter have labels.
