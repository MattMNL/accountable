# Deals

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Rules in detail

- **Detail 1. One rule for every stage change.** Dragging a card, moving it with the keyboard or its menu, and changing the stage on the deal's page or in its edit form all do the same things: set the new stage's probability, set today's close date for Won or Lost, add the timeline entry and make the main contact a customer when the deal is won.
- **Detail 2. Reopening a deal.** A Won or Lost deal moved back to an open stage keeps its close date, which becomes its expected close date again. If that date has passed, the deal shows as late until you change it. Its main contact stays a customer.
- **Detail 3. Fixed probabilities when closed.** Won is always 100% and Lost always 0%. You can set a probability by hand only on the four open stages.
- **Detail 4. Required fields for a deal.** A deal needs a name, an organization, a stage, a close date and a value in whole dollars ($0 or more); the main contact is optional. A new deal starts at New, or at the stage of the column it was added in. Its close date is 30 days from today, or today if it starts at Won or Lost.
- **Detail 5. Who can be a main contact.** The choice is limited to the contacts at the deal's organization. Changing a deal's organization clears its main contact if they're not at the new one. If a contact later moves to another organization, they stay the main contact of their existing deals.
- **Detail 25. A stage filter on the Deals table.** Like the Contacts status filter, it offers All, Open (the four open stages) and each stage, with counts, and starts on All.

## Requirements

- **DEAL-1** A deal has:
  - a name: required, at most 120 characters
  - an organization: required
  - a main contact: optional, chosen from the organization's contacts
  - a stage
  - a value: required, whole dollars from $0 to $100,000,000, typed the way the chosen language writes it (detail 29)
  - a probability of close: a whole percentage from 0 to 100
  - a close date: required
- **DEAL-2** Each stage has a usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%.
  - A deal takes its new stage's probability whenever its stage changes.
  - On an open stage, a probability can be set by hand and is kept until the stage changes.
  - Won and Lost can't be changed by hand.
- **DEAL-3** Moving a deal to Won or Lost sets its close date to today, and you can edit it afterwards. Moving it back to an open stage leaves the close date as it is.
- **DEAL-4** A deal is late when it's open and its close date is before today. A late deal shows a "Late" badge in the table, on its pipeline card and on its page.
- **DEAL-5** The table shows Name, Organization, Main contact, Stage, Value, Probability, Close date and Added by (WHO-2). It's sorted by close date at first, soonest first. A filter above it shows All, Open (the four open stages) or a single stage, each with its count, and starts on All.
- **DEAL-6** A deal's page shows its details, links to its organization and main contact, a stage control, a way to log an activity, and its timeline. The timeline holds its activities and stage changes.
- **DEAL-7** Every stage change follows the same rule (BR-1), wherever it's made.
- **DEAL-8** When a deal is won, its main contact's status becomes Customer if it wasn't already, and "Status changed to Customer" appears in their timeline. The app never lowers a status.

## Data model

**deals**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, ≤ 120 |
| organization_id | integer | required, references organizations |
| main_contact_id | integer | optional, references contacts |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won` or `lost` |
| value | integer | whole dollars, 0 to 100,000,000 |
| probability | integer | 0 to 100 |
| close_date | date | required |
| position | integer | the card's place in its column, from 0 at the top |
| furthest_stage | text | the furthest of New → Qualified → Proposal → Negotiation → Won that the deal has reached, for the funnel |
| created_at, updated_at | datetime | |

## Business rules

- **BR-1, a stage change.** `rules.change_stage(deal, stage, before_id, after_id)` is the only code that changes a stage. Drag, the keyboard, the deal form, the deal page and the "Move to" menu all call it through the API. In one transaction it does this:
  1. If the stage is different, it sets the probability to the stage's usual one, and adds a `stage_changed` event.
  2. If the new stage is Won or Lost, it sets the close date to today.
  3. If the new stage is further along than `furthest_stage`, it raises `furthest_stage`. Lost never counts as further.
  4. If the new stage is Won and the main contact isn't a customer, it sets them to Customer and adds a `status_changed` event.
  5. It puts the deal just before `before_id` in the new column, or just after `after_id` if only that is given (to drop a card last), or at the top if neither is given, and renumbers that column's positions from 0 (Decision 1). A column has at most a few hundred deals, so renumbering is quick.
- **BR-2, a probability set by hand.** This is allowed on open stages only. The API refuses it for Won or Lost. The card shows the probability when it differs from the stage's usual one.
- **BR-4, the main contact.** The API refuses a main contact who isn't at the deal's organization. It checks only when a save changes the main contact or the organization, so a deal keeps a main contact who has since moved to another organization (Decision 5). Changing the organization clears the main contact if they're not at the new one, and the form warns about this before saving: "Dana Lee isn't at Northwind, so the deal has no main contact now." The warning goes once another contact is chosen.

## Decisions

- **Decision 5. The main contact check (BR-4)** runs only when a save changes the main contact or the organization. So a deal keeps a main contact who has since moved to another organization (detail 5). A save that changes the organization without sending a main contact clears the main contact if they aren't at the new organization.
- **Decision 9. The stage control on a deal's page** is a row of six stage buttons with their markers, as one radio group. Where six don't fit side by side, as on an upright phone or tablet, they're in two rows of three, or with text at 200% three rows of two, with each marker above its name.
