# Deleting

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Requirements

- **DEL-1** Delete always asks first. The question names the record, says what will happen to the records linked to it, with how many there are, and warns that this can't be undone. Then the app does exactly what it said:
  - **Deleting an organization** deletes its deals and their activities and stage changes. Its contacts stay, without an organization.
  - **Deleting a contact** deletes the activities logged on them and their status changes, and removes them as the main contact of their deals. The activities logged on those deals stay on the deals.
  - **Deleting a deal** deletes its activities and stage changes.
  - **Deleting an activity** asks first too, but it has no linked records.
- **DEL-2** A delete happens all at once: either everything it said happens, or nothing does.

Products are archived, not deleted (PROD-5). `npm run empty` deletes every record, on the local database only (DATA-5).

## Screens

- **Delete dialog.** For example:
  - Title: "Delete Northwind Traders?"
  - Body: "This also deletes its 3 deals and their 14 activities. Its 5 contacts stay, without an organization. You can't undo this."
  - Buttons: Cancel, which has the focus at first, and "Delete organization" in `--raspberry-strong`.
  - A line with a count of zero is left out.
  - On a phone it stays a dialog in the middle of the screen, with 16 px on either side.
