# Organizations

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Rules in detail

- **Detail 19. Industry.** It's chosen from a fixed list (in "Data model"), which ends with Other.

## Requirements

- **ORG-1** An organization has:
  - a name: required, at most 120 characters, and not the same as another organization's, ignoring capitals
  - a website: optional, a web address. It's shown without "https://" and "www.", and a long one goes onto a second line after a dot where it can
  - an industry: optional, from the list
  - notes: optional, at most 5,000 characters
- **ORG-2** The table shows Name, Industry, Website, Contacts (a count), Open deals (a count), Open value and Added by (WHO-2). It's sorted by name at first.
- **ORG-3** An organization's page shows its details, its contacts, its deals with each one's stage, value and close date, and one timeline. The timeline holds every activity logged on its contacts or deals, its deals' stage changes and its contacts' status changes, each listed once.

## Data model

**organizations**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, ≤ 120, unique on `lower(name)` |
| website | text | optional; shown as a link only if it's an http or https address (`https://` is added if it's missing) |
| industry | text | optional, one of the list below |
| notes | text | optional, ≤ 5,000 |
| created_at, updated_at | datetime | set by the server |

The industries are Software & IT, Financial services, Healthcare, Manufacturing, Retail & e-commerce, Education, Professional services, Logistics & transport, Media & marketing, Real estate & construction, Energy & utilities, Hospitality & travel, Non-profit, Public sector and Other. They're stored under these English names, listed in this order in every language, and shown in the chosen one (LANG-1).
