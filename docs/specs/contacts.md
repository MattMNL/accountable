# Contacts

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

## Rules in detail

- **Detail 16. Status changes.** Every change of a contact's status adds a timeline entry, whether you made it or the app did. The app only ever raises a status to Customer.
- **Detail 17. Contact names.** A contact has a first name, which is required, and a last name, which is optional. Everywhere the name shows, it reads "First Last".

## Requirements

- **CON-1** A contact has:
  - a first name: required, at most 60 characters
  - a last name: optional, at most 60 characters
  - an email: optional, a valid address, and not the same as another contact's, ignoring capitals
  - a phone number: optional, free text
  - a job title: optional
  - an organization: optional
  - a status: Lead, Qualified or Customer, Lead for a new contact
- **CON-2** The table shows Name, Organization, Job title, Email, Phone, Status and Added by (WHO-2). A filter above it shows All, Lead, Qualified or Customer, each with its count. It's sorted by name at first.
- **CON-3** A contact's page shows their details, a link to their organization, the deals they're the main contact of, a way to log an activity, and their timeline. The timeline holds the activities logged on them, the activities logged on their deals and their status changes.

## Data model

**contacts**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| first_name | text | required, ≤ 60 |
| last_name | text | optional, ≤ 60 |
| email | text | optional, valid, unique on `lower(email)` when present |
| phone, job_title | text | optional |
| organization_id | integer | optional, references organizations; set to empty when the organization is deleted |
| status | text | `lead`, `qualified` or `customer`; `lead` by default |
| created_at, updated_at | datetime | |

## Business rules

- **BR-5, status changes.** Any change of a contact's status, by hand or automatic, adds a `status_changed` event. The only automatic change is to Customer, under BR-1.
