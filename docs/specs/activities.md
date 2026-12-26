# Activities and timelines

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Rules in detail

- **Detail 9. Activity types.** Note, call, email and meeting.
- **Detail 10. When an activity happened.** This is a date and time, which defaults to now and can be in the future for something planned. A follow-up is a date only.
- **Detail 11. What a follow-up says.** The task text is the activity's description, so there's no separate "next step" field.
- **Detail 12. Marking a follow-up done.** You can mark it done, and undo that, from the dashboard and from the timeline. Neither adds a timeline entry.
- **Detail 13. Automatic entries can't be edited.** Stage and status changes are read-only. Only activities you logged can be edited or deleted.
- **Detail 15. Where a deal's activities appear.** They follow its current main contact: if the main contact changes, the activities move to the new contact's timeline. A deal's stage changes appear on the deal's own timeline and its organization's timeline, but not on the contact's.

## Requirements

- **ACT-1** An activity has:
  - a type: Note, Call, Email or Meeting
  - the contact or the deal it's logged on
  - a description: required, at most 5,000 characters
  - when it happened: a date and time, now by default, and possibly in the future
  - a follow-up date: optional
  - whether the follow-up is done
- **ACT-2** An activity can be logged from any contact or deal page, and edited or deleted from any timeline it appears in. Editing can change anything except the contact or deal it's logged on (Decision 7).
- **ACT-3** A follow-up that isn't done shows on the dashboard when it's overdue or due within the next 7 days. It can be marked done, and back to not done, from the dashboard and from the timeline.
- **TL-1** A timeline lists its entries newest first, by when they happened. An entry in the future is labelled "Upcoming".
- **TL-2** Each stage change adds an entry such as "Moved from Proposal to Negotiation" to the deal's timeline. Each status change adds an entry such as "Status changed from Lead to Qualified" to the contact's timeline. Both kinds are read-only.
- **TL-3** On contact and organization timelines, each entry says which record it's about, such as "on deal Northwind renewal", and links to it.
- **TL-4** A timeline shows its 50 newest entries, with a "Show more" button for the rest.

## Data model

**activities**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| type | text | `note`, `call`, `email` or `meeting` |
| contact_id, deal_id | integer | exactly one is set (a check constraint) |
| description | text | required, ≤ 5,000 |
| occurred_at | datetime | required |
| follow_up_on | date | optional |
| done | boolean | false by default |
| created_at, updated_at | datetime | |

**events**: the automatic timeline entries

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| kind | text | `stage_changed` (with deal_id) or `status_changed` (with contact_id) |
| deal_id, contact_id | integer | one is set, matching the kind |
| from_value, to_value | text | the stage or status before and after |
| occurred_at | datetime | when it happened |

## Business rules

- **BR-6, timeline rollups.**
  - A contact's timeline is made of their activities, the activities on the deals where they're currently the main contact, and their status events.
  - An organization's timeline is made of the activities on its contacts and its deals, its deals' stage events and its contacts' status events, each listed once.
  - Rollups are worked out when they're read and never copied, so changing a main contact moves the deal's activities to the new contact's timeline.

## Decisions

- **Decision 7. An activity stays on its record.** Editing it can change anything except the contact or deal it's logged on.

## Screens

- **Timeline entries.** Each entry shows:
  - an icon for its type: note, call, email, meeting, stage change or status change
  - the description
  - when it happened, which opens the full date ("Full dates" in [accessibility.md](accessibility.md))
  - who logged it or made the change, as "by Dana Ortiz" (WHO-2)
  - the record it's about, where that's needed (TL-3)
  - a follow-up chip with a Done checkbox, the date and a pill when it's overdue or due today. What doesn't fit on its line wraps in line with "Done"
  - Edit and Delete for logged activities. On an upright phone they're beside the description, and the rest has the full width under it
- **Logging an activity on a phone.** The form is at the top of the timeline, as on a computer, and the "Log activity" link near the top of the page goes to it. The four types are two by two when they don't fit in one row, and one under another with text at 200%.
