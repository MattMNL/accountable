# Search

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Rules in detail

- **Detail 20. What searches match.**
  - A table's search matches any text column the table shows. A website is found with or without its "www.", which the table doesn't show (ORG-1).
  - The top bar's search matches the names of organizations, contacts, deals and active products, and contacts' emails. It opens with Ctrl+K, or ⌘K on a Mac, and shows up to 5 results of each kind. An archived product isn't among them: it's in the Products table, under "Archived" (detail 30).

## Requirements

- **SRCH-1** The top bar's search finds organizations, contacts, deals and active products whose name contains what you type, ignoring capitals. For contacts it matches the first name, the last name, the full name and the email.
  - Results are grouped by kind, with up to 5 of each.
  - The arrow keys and Enter open a result.
  - Ctrl+K, or ⌘K on a Mac, opens it from anywhere.
  - On a phone and a tablet, a tap opens it and a tap on a result opens that. A Close button closes it.
- **PERF-2** The top bar's search shows results within 300 ms of the last keystroke.

## Decisions

- **Decision 35. Ignoring capitals on both databases.** SQLite's own `lower()` changes only A to Z, so "élan" wouldn't find "ÉLAN Studio", while Postgres's changes every letter. `db.fold()` lowers text the same way on both: on SQLite it calls a function the app registers on each connection, Python's `str.lower`, and on Postgres it's `lower()`. The top bar's search compares `fold()` of each name with `fold()` of what was typed. The unique indexes are built on `lower()`, and the duplicate checks for organizations and contacts use it too (detail 18). The check on a product's name uses `fold()`, so "Café plan" and "CAFÉ PLAN" are the same name on both databases.

## Screens

- **The search** opens over the page: the field, the results in their groups, each with its kind's icon, name and detail, and a line of key hints at the foot. An organization's detail is its industry, in the chosen language, and a product's is its unit price.
  - On a tablet, a "Close" button beside the field takes the place of the hints.
  - On a phone it's the same, but fills the screen, with the field at the top so that the on-screen keyboard doesn't cover the results. Long names wrap rather than being cut off.
