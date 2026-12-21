# Search

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Rules in detail

- **Detail 20. What searches match.**
  - A table's search matches any text column the table shows.
  - The top bar's search matches the names of organizations, contacts and deals, and contacts' emails. It opens with Ctrl+K, or ⌘K on a Mac, and shows up to 5 results of each kind.

## Requirements

- **SRCH-1** The top bar's search finds organizations, contacts and deals whose name contains what you type, ignoring capitals. For contacts it matches the first name, the last name, the full name and the email.
  - Results are grouped by kind, with up to 5 of each.
  - The arrow keys and Enter open a result.
  - Ctrl+K, or ⌘K on a Mac, opens it from anywhere.
- **PERF-2** The top bar's search shows results within 300 ms of the last keystroke.
