# Spec: Accountable

This spec describes Accountable as it stands today: the problem it solves, what it does and how it's built. It's the one description of the whole product. A change brings it up to date, so that once the change is merged, the spec describes the product with that change in it. The stack is in `docs/TECH_STACK.md`. The look follows the brand skill (`.claude/skills/brand`), which comes before any general design guidance.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and it's a pleasure to use.

**Who it's for.** One salesperson at a small business that sells B2B software and services to companies in many industries. They use Accountable on their own computer every day and aren't technical. The rest of the sales team joins later. No other systems are involved yet.

**What it does.**

- **Dashboard**, the landing page: how sales are going at a glance, and the follow-ups that need doing.
- **Pipeline**: the open deals, and the deals closed in the last 30 days, as cards on a board with one column per stage. Moving a card changes the deal's stage.
- **Deals**, **Contacts** and **Organizations**: a table of each, and a page for each record with its linked records and a timeline of everything that has happened.
- A search in the top bar finds organizations, contacts and deals from any page.
- Activities (notes, calls, emails and meetings) are logged on contacts and deals, and a follow-up date turns one into a task on the dashboard.
- Realistic sample data, for a business selling B2B software and services, makes every screen look alive the first time it starts.
- A dark mode, turned on with a switch at the foot of the sidebar and remembered in the browser.

**Not included.** Sign-in, user accounts or several users; following the device's own dark mode setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data; undo after a delete; selecting several rows at once; archiving; and any history beyond the timelines. "Later", at the end, says which of these are planned.

## Rules in detail

These settle the finer points of how Accountable behaves. The requirements below include each one, and the code cites them by number, such as "detail 17".

1. **One rule for every stage change.** Dragging a card, moving it with the keyboard and changing the stage on the deal's page or in its edit form all do the same things: set the new stage's probability, set today's close date for Won or Lost, add the timeline entry and make the main contact a customer when the deal is won.
2. **Reopening a deal.** A Won or Lost deal moved back to an open stage keeps its close date, which becomes its expected close date again. If that date has passed, the deal shows as late until you change it. Its main contact stays a customer.
3. **Fixed probabilities when closed.** Won is always 100% and Lost always 0%. You can set a probability by hand only on the four open stages.
4. **Required fields for a deal.** A deal needs a name, an organization, a stage, a close date and a value in whole dollars ($0 or more); the main contact is optional. A new deal starts at New, or at the stage of the column it was added in. Its close date is 30 days from today, or today if it starts at Won or Lost.
5. **Who can be a main contact.** The choice is limited to the contacts at the deal's organization. Changing a deal's organization clears its main contact if they're not at the new one. If a contact later moves to another organization, they stay the main contact of their existing deals.
6. **What dates mean.**
   - "Today" is the computer's own date.
   - A deal is late from the day after its close date.
   - A follow-up due today counts as due, and it's overdue from the next day.
   - "The last 12 months" means this month and the 11 before it.
7. **Where a card lands.** A card goes to the top of its column when it gets there any way other than by dragging, for example when it's added in that column or its stage is changed in a form.
8. **No filter on the board.** Each column scrolls on its own, and the top bar's search finds a deal.
9. **Activity types.** Note, call, email and meeting.
10. **When an activity happened.** This is a date and time, which defaults to now and can be in the future for something planned. A follow-up is a date only.
11. **What a follow-up says.** The task text is the activity's description, so there's no separate "next step" field.
12. **Marking a follow-up done.** You can mark it done, and undo that, from the dashboard and from the timeline. Neither adds a timeline entry.
13. **Automatic entries can't be edited.** Stage and status changes are read-only. Only activities you logged can be edited or deleted.
14. **What recent activity shows.** The dashboard lists the 10 newest logged activities, stage changes and status changes, by when they were recorded. New records aren't listed.
15. **Where a deal's activities appear.** They follow its current main contact: if the main contact changes, the activities move to the new contact's timeline. A deal's stage changes appear on the deal's own timeline and its organization's timeline, but not on the contact's.
16. **Status changes.** Every change of a contact's status adds a timeline entry, whether you made it or the app did. The app only ever raises a status to Customer.
17. **Contact names.** A contact has a first name, which is required, and a last name, which is optional. Everywhere the name shows, it reads "First Last".
18. **Duplicates.** No two contacts can have the same email, and no two organizations the same name, ignoring capitals. If you try to save a duplicate, the app refuses and names the record that already has it.
19. **Industry.** It's chosen from a fixed list (in "Data model"), which ends with Other.
20. **What searches match.**
    - A table's search matches any text column the table shows.
    - The top bar's search matches the names of organizations, contacts and deals, and contacts' emails. It opens with Ctrl+K, or ⌘K on a Mac, and shows up to 5 results of each kind.
21. **The funnel** is a conversion funnel. It follows the deals added in the last 12 months through the stages (DASH-5), because the open value in each stage today is already on the pipeline visual (DASH-4).
22. **Sample data dates** are set from the day it's loaded. That way "due this week", "late" and "the last 30 days" are true whenever you load it.
23. **How much sample data.** About 25 organizations, 80 contacts, 60 deals and 200 activities. The large data set is used only by the tests, in their own database.
24. **The first run.** Once Node 24 or later and uv are installed, `npm run dev` does everything else: it installs any missing packages, creates the database with the sample data, starts the app and opens the browser at the dashboard (RUN-1). `docs/STATUS.md` explains the one-time install in plain steps for Mac, Windows and Linux.
25. **A stage filter on the Deals table.** Like the Contacts status filter, it offers All, Open (the four open stages) and each stage, with counts, and starts on All.

## Requirements

Each requirement has an ID, so that the code, the tests and each change's plan can refer to it.

### General

- **GEN-1** Accountable runs on the user's own computer and is used in a browser at `http://localhost:5173`. It needs no internet connection once installed.
- **GEN-2** Every change is saved as it's made. It's still there after a browser refresh and after the app is restarted.
- **GEN-3** It works in current Chrome, Edge, Firefox and Safari, in light and dark mode, at 1280 pixels wide and above. At 1280 pixels nothing scrolls sideways except the pipeline board.
- **GEN-4** There's no sign-in. The server only accepts connections from the same computer, addressed to `localhost` or `127.0.0.1` (Decision 21).
- **GEN-5** Money is in US dollars, in whole dollars, and always shown with its `$` sign.
- **GEN-6** There's a dark mode as well as the light one, across every section, including the charts, dialogs, menus, tooltips and messages. Light is the default. The choice is remembered in the browser, not the database, so each browser keeps its own and `npm run seed` doesn't change it. It's applied before the page is drawn, so a dark page never shows light first (Decision 26).

### Navigation and layout

- **NAV-1** A sidebar links to Dashboard, Pipeline, Deals, Contacts and Organizations and shows which one is open. The app opens on the Dashboard.
- **NAV-2** A top bar on every page holds the global search (SRCH-1).
- **NAV-3** Every page and every record has its own web address. Refreshing keeps you where you were, including a table's search, sort and filter, and the browser's Back button works (Decision 11).
- **NAV-4** A switch labelled "Dark mode" at the foot of the sidebar, below the page links, turns dark mode on and off from any page (GEN-6). If the browser blocks site data, the switch still works until the page is reloaded, and a line under it says the choice can't be kept.

### Tables

These apply to the Organizations, Contacts and Deals tables.

- **TBL-1** A search box filters the rows as you type. It matches any text column shown, ignoring capitals.
- **TBL-2** Clicking a column heading sorts by it, and clicking again reverses the order. The heading shows which way the column is sorted.
- **TBL-3** An Add button opens a form for a new record. When it's saved, the new record appears in the table.
- **TBL-4** Each row has Edit, which opens the same form filled in, and Delete (DEL-1). Clicking a record's name opens its page.
- **TBL-5** The table says how many rows it shows out of how many, such as "Showing 12 of 3,000 contacts".
- **TBL-6** Forms check what you enter before saving and say in words what to fix, next to the field, in the words of Decision 4. The server checks again and has the final say.

### Organizations

- **ORG-1** An organization has:
  - a name: required, at most 120 characters, and not the same as another organization's, ignoring capitals
  - a website: optional, a web address
  - an industry: optional, from the list
  - notes: optional, at most 5,000 characters
- **ORG-2** The table shows Name, Industry, Website, Contacts (a count), Open deals (a count) and Open value. It's sorted by name at first.
- **ORG-3** An organization's page shows its details, its contacts, its deals with each one's stage, value and close date, and one timeline. The timeline holds every activity logged on its contacts or deals, its deals' stage changes and its contacts' status changes, each listed once.

### Contacts

- **CON-1** A contact has:
  - a first name: required, at most 60 characters
  - a last name: optional, at most 60 characters
  - an email: optional, a valid address, and not the same as another contact's, ignoring capitals
  - a phone number: optional, free text
  - a job title: optional
  - an organization: optional
  - a status: Lead, Qualified or Customer, Lead for a new contact
- **CON-2** The table shows Name, Organization, Job title, Email, Phone and Status. A filter above it shows All, Lead, Qualified or Customer, each with its count. It's sorted by name at first.
- **CON-3** A contact's page shows their details, a link to their organization, the deals they're the main contact of, a way to log an activity, and their timeline. The timeline holds the activities logged on them, the activities logged on their deals and their status changes.

### Deals

- **DEAL-1** A deal has:
  - a name: required, at most 120 characters
  - an organization: required
  - a main contact: optional, chosen from the organization's contacts
  - a stage
  - a value: required, whole dollars from $0 to $100,000,000
  - a probability of close: a whole percentage from 0 to 100
  - a close date: required
- **DEAL-2** Each stage has a usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100% and Lost 0%.
  - A deal takes its new stage's probability whenever its stage changes.
  - On an open stage, a probability can be set by hand and is kept until the stage changes.
  - Won and Lost can't be changed by hand.
- **DEAL-3** Moving a deal to Won or Lost sets its close date to today, and you can edit it afterwards. Moving it back to an open stage leaves the close date as it is.
- **DEAL-4** A deal is late when it's open and its close date is before today. A late deal shows a "Late" badge in the table, on its pipeline card and on its page.
- **DEAL-5** The table shows Name, Organization, Main contact, Stage, Value, Probability and Close date. It's sorted by close date at first, soonest first. A filter above it shows All, Open (the four open stages) or a single stage, each with its count, and starts on All.
- **DEAL-6** A deal's page shows its details, links to its organization and main contact, a stage control, a way to log an activity, and its timeline. The timeline holds its activities and stage changes.
- **DEAL-7** Every stage change follows the same rule (BR-1), wherever it's made.
- **DEAL-8** When a deal is won, its main contact's status becomes Customer if it wasn't already, and "Status changed to Customer" appears in their timeline. The app never lowers a status.

### Pipeline

- **PIPE-1** The board has six columns, New, Qualified, Proposal, Negotiation, Won and Lost, each with its deals as cards.
- **PIPE-2** The open columns show every open deal at that stage. The Won and Lost columns show only the deals whose close date is in the last 30 days, including today. All the others are still in the Deals table.
- **PIPE-3** Dragging a card to another column changes the deal's stage (BR-1). Dragging it within a column changes its place. A card can be dropped anywhere in a column, and it stays there after a refresh.
- **PIPE-4** Cards can also be moved with the keyboard:
  - Space picks a card up, the arrow keys move it, Space drops it and Escape cancels.
  - Up and down move it within its column, and left and right to the same place in the next column, or below its last card, or into it when it's empty. The card goes where the key says, whatever the window's height, not to whatever happens to be nearest.
  - Each card's menu also has a "Move to" list of stages.
  - A screen reader hears where the card is at each step.
- **PIPE-5** Each column can add a new deal that starts at that stage, at the top of the column.
- **PIPE-6** The board shows the total value, the count and the expected revenue of all open deals. Each open column shows the same three figures for its own deals, and Won and Lost show their count and total value.
  - Expected revenue is the sum of each deal's value times its probability.
  - The figures change the moment a card is dropped, before the server replies.
  - If saving the move fails, the card goes back to where it was and an error message says so.
- **PIPE-7** A card shows:
  - the deal's name, its organization and its value
  - its close date
  - its main contact, if it has one
  - its probability, if it was set by hand
  - a Late badge, if it's late

  Opening a card opens the deal's page.

### Activities and timelines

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

### Dashboard

- **DASH-1** Four figures at the top:
  - **Open pipeline:** the total value of open deals, and their count
  - **Expected revenue:** of the open deals
  - **Won this month:** the value won this month and the number of deals, and how that compares with last month (Decision 20)
  - **Follow-ups:** the number overdue, and the number due in the next 7 days
- **DASH-2** A line chart of revenue won per month, over the last 12 months. A won deal counts in the month of its close date.
- **DASH-3** A bar chart of the number of deals won per month, over the same 12 months.
- **DASH-4** A visual of the open pipeline: the value, count and expected revenue in each open stage.
- **DASH-5** A funnel. It counts the deals added in the last 12 months and shows the value that reached each stage from New to Won, with the percentage that carried on from one stage to the next.
  - A deal counts as reaching every stage up to the furthest one it got to. A deal that reached Proposal and was then lost counts at New, Qualified and Proposal.
- **DASH-6** Recent activity: the 10 newest logged activities, stage changes and status changes, each with when it was recorded and a link to its record.
- **DASH-7** Follow-ups: every follow-up that isn't done and is overdue or due in the next 7 days, soonest first, overdue ones marked as overdue. Each one shows its type, its description, its record and its due date, and can be marked done (Decision 8).
- **DASH-8** The figures match the data and are up to date whenever the dashboard is opened. A chart can also be shown as a table.

### Search

- **SRCH-1** The top bar's search finds organizations, contacts and deals whose name contains what you type, ignoring capitals. For contacts it matches the first name, the last name, the full name and the email.
  - Results are grouped by kind, with up to 5 of each.
  - The arrow keys and Enter open a result.
  - Ctrl+K, or ⌘K on a Mac, opens it from anywhere.

### Deleting

- **DEL-1** Delete always asks first. The question names the record, says what will happen to the records linked to it, with how many there are, and warns that this can't be undone. Then the app does exactly what it said:
  - **Deleting an organization** deletes its deals and their activities and stage changes. Its contacts stay, without an organization.
  - **Deleting a contact** deletes the activities logged on them and their status changes, and removes them as the main contact of their deals. The activities logged on those deals stay on the deals.
  - **Deleting a deal** deletes its activities and stage changes.
  - **Deleting an activity** asks first too, but it has no linked records.
- **DEL-2** A delete happens all at once: either everything it said happens, or nothing does.

### Data, commands and sample data

- **DATA-1** The data is kept in a SQLite file on the computer, which git ignores.
- **DATA-2** On first start, when there's no database yet, the app creates it and fills it with the sample data.
- **DATA-3** `npm run seed` warns that it will replace all the data with the sample data, and does so only if you type `yes`. It works while the app is running; refresh the browser afterwards.
- **DATA-4** The sample data is for a business selling B2B software and services, with deals from about $5,000 to $150,000. It contains:
  - organizations across several industries
  - contacts at every status, with job titles that fit
  - deals at every stage: deals won and lost spread over the past 12 months, some of them in the last 30 days; open deals expected to close in the months ahead; and a few running late
  - activities, with some follow-ups due in the next 7 days and some overdue

  Its dates are set from the day it's loaded, and the timelines and the funnel agree with each deal's history.
- **RUN-1** One documented command, `npm run dev`, starts Accountable on Mac, Linux and Windows once Node 24 or later and uv are installed. It installs anything missing, starts the app and opens the browser on the dashboard.

### Accessibility

- **A11Y-1** Everything can be done with the keyboard, including moving pipeline cards. A "Skip to content" link comes first.
- **A11Y-2** Keyboard focus is always visible.
- **A11Y-3** Text meets WCAG AA contrast: 4.5:1, or 3:1 for large text. Field outlines, icons and chart marks that you need to see meet 3:1, or the same information is also given in text. Both hold in light and dark mode.
- **A11Y-4** Colour is never the only way something is shown. Late, overdue, stage and status always have a word or an icon too.
- **A11Y-5** Dialogs keep the focus inside them, close with Escape and return the focus to where it was.
- **A11Y-6** Every chart has a short text summary and can be shown as a table.

### Speed

- **PERF-1** With the large test data (1,000 organizations, 3,000 contacts, 2,000 deals and 10,000 activities), every page shows its data within 1 second, and sorting, searching and filtering a table update within 100 ms.
- **PERF-2** The top bar's search shows results within 300 ms of the last keystroke.
- **PERF-3** A moved card and its totals update at once, without waiting for the server.

## Design

### Architecture

```
Browser: React app (Vite dev server, port 5173)
   │  /api/* is passed on to the backend by Vite
   ▼
FastAPI backend (Uvicorn, 127.0.0.1:8000)
   │  SQLAlchemy Core
   ▼
SQLite file: data/accountable.db
```

- The backend owns every rule: stage changes, probabilities, close dates, status changes, delete cascades, the dashboard's figures and the funnel. The frontend shows what the API returns. The one exception is the pipeline totals, which the frontend works out itself to update them at once (PIPE-6) and which use the same formula (Decision 16).
- In the backend, `routes/` handles HTTP only. The modules below it hold the queries and know nothing about HTTP. Queries use SQLAlchemy Core expressions with no SQLite-only functions, and date maths happens in Python, so only `db.py` knows the database is SQLite.
- In the frontend, components show data and call hooks. Logic worth testing, such as moves and totals, chart summaries, table filtering and form rules, lives in plain `.ts` files with tests beside them.
- Both servers listen on `127.0.0.1` only, and answer only requests addressed to `localhost` or `127.0.0.1`, so a web page can't reach the data by pointing its own name at this computer (DNS rebinding, Decision 21).
- The tests use ports 8100 and 5180 with their own database, so they can run while the app is open.

### Repository layout

```
package.json            scripts: dev, seed, test, check, format; frontend/ is a workspace
eslint.config.js, .prettierrc.json, .prettierignore, .gitleaks.toml
                        the checks' settings (Decision 23)
lefthook.yml            the git pre-commit hook (Decision 24)
.github/workflows/ci.yml
                        CI: gitleaks, then npm run check:quick, on every push (Decision 25)
.claude/settings.json, .claude/hooks/
                        Claude Code's hooks: the checks when it stops, and .env kept safe (Decision 24)
.claude/agents/         the reviewer and ui-check subagents (Decision 28)
.claude/skills/brand/   the brand skill: Accountable's fonts, colours and tone, for any UI work
.mcp.json               the Playwright MCP server, which ui-check drives (Decision 28)
pyproject.toml, uv.lock, .python-version
scripts/dev.mjs         the one command (Node built-ins only)
scripts/servers.mjs     starts and stops both servers, for dev.mjs and the tests
scripts/steps.mjs       runs npm scripts in turn, then a summary, for test.mjs and check.mjs
scripts/test.mjs        npm test: every set of tests
scripts/check.mjs       npm run check and check:quick: the checks, then the tests
scripts/check-citations.mjs
                        npm run check:citations: code cites the spec, not a change's plan (Decision 23)
backend/accountable/
  main.py               FastAPI app, error handlers and routers
  db.py                 engine, tables, connection setup
  clock.py, meta.py     today and now; stages, statuses, activity types, industries
  errors.py, schemas.py errors, and Pydantic request and response models
  routes/               one router per area, HTTP only
  organizations.py, contacts.py, deals.py, activities.py
                        reading and writing each kind of record
  rules.py              stage changes, status changes, late and overdue
  deletes.py            delete impact and cascades
  timeline.py           timeline queries and rollups
  search.py, pipeline.py, dashboard.py
                        search, the board's columns, dashboard figures and funnel
  seed/                 sample data generator and the seed command
backend/tests/          pytest
frontend/src/
  api/                  fetch client, query keys and what each change refreshes, types
  components/           buttons, badges, dialogs, data table, money and date formats
  features/             one folder per area, with its pages, forms, query hooks and logic
  lib/                  formatting, dates, table search and sort, delete messages, the colour
                        mode (theme.ts) and contrast maths (contrast.ts)
  styles/               tokens.css (brand variables, light and dark) and its test, global.css
e2e/                    Playwright Test, with the installed Chrome; support/ starts the servers
data/                   the database (ignored by git)
docs/                   this spec, TECH_STACK.md, STANDARDS.md, STATUS.md, REVIEW.md, IMPROVE.md and mockups/
docs/changes/<branch>/  each change's intent.md and plan.md
```

### Data model

All tables use SQLAlchemy Core. Datetimes are stored in UTC without a zone, sent by the API with a `Z` and shown in local time (Decision 17). Close dates and follow-up dates are calendar dates without a time.

**organizations**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, ≤ 120, unique on `lower(name)` |
| website | text | optional; shown as a link only if it's an http or https address (`https://` is added if it's missing) |
| industry | text | optional, one of the list below |
| notes | text | optional, ≤ 5,000 |
| created_at, updated_at | datetime | set by the server |

The industries are Software & IT, Financial services, Healthcare, Manufacturing, Retail & e-commerce, Education, Professional services, Logistics & transport, Media & marketing, Real estate & construction, Energy & utilities, Hospitality & travel, Non-profit, Public sector and Other.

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

- The tables have indexes on every foreign key, on `deals(stage, position)`, on `activities(done, follow_up_on)` and on `events(occurred_at)`.
- Every connection turns on SQLite's foreign keys as a safety net, with WAL mode and a 5-second busy timeout (Decision 3). The deletes themselves are done explicitly in code (DEL-2), so that they match the counts in the dialog exactly.

### Business rules

- **BR-1, a stage change.** `rules.change_stage(deal, stage, before_id, after_id)` is the only code that changes a stage. Drag, the keyboard, the deal form, the deal page and the "Move to" menu all call it through the API. In one transaction it does this:
  1. If the stage is different, it sets the probability to the stage's usual one, and adds a `stage_changed` event.
  2. If the new stage is Won or Lost, it sets the close date to today.
  3. If the new stage is further along than `furthest_stage`, it raises `furthest_stage`. Lost never counts as further.
  4. If the new stage is Won and the main contact isn't a customer, it sets them to Customer and adds a `status_changed` event.
  5. It puts the deal just before `before_id` in the new column, or just after `after_id` if only that is given (to drop a card last), or at the top if neither is given, and renumbers that column's positions from 0 (Decision 1). A column has at most a few hundred deals, so renumbering is quick.
- **BR-2, a probability set by hand.** This is allowed on open stages only. The API refuses it for Won or Lost. The card shows the probability when it differs from the stage's usual one.
- **BR-3, late and overdue.** The server works these out against the computer's own date, from `clock.py` (Decision 2), and returns them as `is_late` and `is_overdue`, so every screen agrees.
- **BR-4, the main contact.** The API refuses a main contact who isn't at the deal's organization. It checks only when a save changes the main contact or the organization, so a deal keeps a main contact who has since moved to another organization (Decision 5). Changing the organization clears the main contact if they're not at the new one, and the form warns about this before saving: "Dana Lee isn't at Northwind, so the deal has no main contact now." The warning goes once another contact is chosen.
- **BR-5, status changes.** Any change of a contact's status, by hand or automatic, adds a `status_changed` event. The only automatic change is to Customer, under BR-1.
- **BR-6, timeline rollups.**
  - A contact's timeline is made of their activities, the activities on the deals where they're currently the main contact, and their status events.
  - An organization's timeline is made of the activities on its contacts and its deals, its deals' stage events and its contacts' status events, each listed once.
  - Rollups are worked out when they're read and never copied, so changing a main contact moves the deal's activities to the new contact's timeline.
- **BR-7, the dashboard.**
  - **Open:** stages New to Negotiation.
  - **Expected revenue:** the sum of value × probability ÷ 100, rounded half up to whole dollars, worked out the same way by the server and the board (Decision 16).
  - **Months:** calendar months in local time. A month with nothing won shows as zero, not as a gap.
  - **Funnel:** the deals whose `created_at` falls in the last 12 months. Each stage's value is the sum of the values of the deals whose `furthest_stage` is at that stage or beyond it.

### API

All the endpoints are under `/api` and use JSON.

| Endpoint | What it does |
|---|---|
| `GET /api/meta` | Stages with their usual probabilities, statuses, activity types and industries: one source for both ends |
| `GET /api/organizations` | Every organization, with its contact count, open deal count and open value |
| `POST /api/organizations`, `PATCH /api/organizations/{id}` | Create or edit one |
| `GET /api/organizations/{id}` | One organization with its contacts and deals |
| `GET /api/organizations/{id}/delete-impact` | The counts for the delete dialog |
| `DELETE /api/organizations/{id}` | Delete it under DEL-1 |
| `GET /api/organizations/{id}/timeline?before=&limit=50` | One page of its timeline |
| The same six for `/api/contacts` and `/api/deals` | Contacts include their organization's name, and deals include the organization's and main contact's names and `is_late` |
| `POST /api/deals/{id}/move` | `{stage, before_id, after_id}`, which runs BR-1 and returns the changed deals |
| `GET /api/pipeline` | The six columns with their cards in order and their totals |
| `POST /api/activities`, `PATCH /api/activities/{id}`, `DELETE /api/activities/{id}` | Log, edit (including `done`) and delete activities |
| `GET /api/dashboard` | Every dashboard figure in one reply |
| `GET /api/search?q=` | Up to 5 organizations, contacts and deals |

- A form error returns `422` with `{"errors": {"field": "message"}}`, in the words shown to the user (Decision 4).
- A duplicate returns `409` with the message and the existing record (`{"kind", "id", "name"}`), so the form can link to it.
- A missing record returns `404`.
- A request addressed to any name other than `localhost` or `127.0.0.1` returns `400` (Decision 21).
- `PATCH /api/deals/{id}` with a new stage goes through BR-1.

### Frontend

- **Libraries:** these are popular and maintained, as the tech stack asks.
  - React Router for pages.
  - TanStack Query to fetch, cache and update optimistically.
  - TanStack Table with TanStack Virtual for tables of thousands of rows.
  - dnd-kit, core and sortable, for the board, with its keyboard sensor and screen reader announcements.
  - Recharts for the revenue line and the deals won bars, with its accessibility layer. The bullet bars and the funnel are small React components in HTML and SVG (Decision 10).
  - Radix UI primitives for dialogs, alert dialogs, menus, selects, tooltips, toasts and checkboxes.
  - cmdk for the Ctrl+K search.
  - React Hook Form with Zod for forms.
  - date-fns for dates and lucide-react for icons.
  - Fontsource for the fonts.
- **Styling:** CSS Modules and the CSS variables in `styles/tokens.css`. Every colour, size and radius comes from a variable, and no other CSS file writes a colour. Colour tokens are named for their role, such as `--inverse` for a surface that is dark in light mode and light in dark mode, so dark mode is a second set of values in a `:root[data-theme='dark']` block (Decision 26). The charts take their colours as `var()` (Decision 27).
- **Data:** tables load all their rows once, then search and sort in the browser. At a few thousand rows this is quicker than asking the server each time. After any change, the queries it affects are refreshed, from one list in `api/keys.ts`.
- **Pipeline:** the board renders every card. At a realistic scale that's a few hundred open deals plus 30 days of closed ones, so it doesn't need virtualizing. The large test data checks this (PERF-1).

### Decisions

These settle finer points of the design. The code cites them by number, such as "Decision 16".

1. **Dropping a card last in a column.** The move endpoint takes `{stage, before_id, after_id}`. If `before_id` is set, the card goes just before that card. If only `after_id` is set, it goes just after that card. If neither is set, it goes to the top.
2. **The clock.** All code gets today and now from `clock.py`, and only pytest fixes them.
3. **SQLite settings.** WAL mode and a 5-second busy timeout let `npm run seed` replace the data while the app runs (DATA-3), without blocking reads.
4. **Error messages.** Pydantic validators raise `ValueError` with the words the user sees. A handler for `RequestValidationError` turns each error into `{"errors": {field: message}}`, strips Pydantic's "Value error, " prefix, and gives type errors the field's own message. The frontend's form checks (`lib/forms.ts` and each feature's `schema.ts`) use the same words:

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

5. **The main contact check (BR-4)** runs only when a save changes the main contact or the organization. So a deal keeps a main contact who has since moved to another organization (detail 5). A save that changes the organization without sending a main contact clears the main contact if they aren't at the new organization.
6. **Date windows.** "Due in the next 7 days" runs from today to 7 days from today, both included. The Won and Lost columns show close dates from 29 days ago to today.
7. **An activity stays on its record.** Editing it can change anything except the contact or deal it's logged on.
8. **Marking a follow-up done on the dashboard** leaves it in the list, struck through, with its button now reading "Undo", until the dashboard is next opened. The figures update at once (detail 12).
9. **The stage control on a deal's page** is a row of six stage buttons with their markers, as one radio group.
10. **Charts.** The revenue line and the deals won bars use Recharts, with its accessibility layer. The bullet bars and the funnel are small React components in HTML and SVG. Their shapes are simple, and Recharts' own funnel draws trapezoids, not Mockup C's centred bars and bands.
11. **Table state in the address.** Each table's search, sort and filter live in the query string, replaced as you type, so a refresh and the Back button keep them (NAV-3).
12. **Accessibility checks** use `@axe-core/playwright` in the end-to-end tests, as well as the checks by hand. Each axe check first waits for the animations that end, such as a dialog fading in, so that it measures the page as people read it; endless ones, such as a skeleton's pulse, keep running. The checks that depend on colour (axe on the pages and on the dialogs, search, chart tables and card menu, and the visible focus) run in light and dark mode.
13. **End-to-end tests run one at a time** (one worker), on a database the setup seeds. Files that change data reseed it first.
14. **`dev.mjs` options.** It reads `ACCOUNTABLE_API_PORT` and `ACCOUNTABLE_WEB_PORT`, and takes `--no-open`, so a test can run it on spare ports. Users never need them.
15. **`npm test`** runs `scripts/test.mjs`, which runs `test:types` (`tsc --noEmit`), `test:unit` (Vitest, with coverage), `test:api` (pytest, with coverage) and `test:e2e` (Playwright) in turn, through `scripts/steps.mjs`. Each set runs even when one before it failed, so one run shows everything that's wrong. It ends with a summary of what passed and failed, and exits with 1 if anything failed.
16. **Rounding expected revenue.** Python and TypeScript both work it out as (the sum of value × probability + 50) ÷ 100, rounded down. Python's `round` rounds halves to even and JavaScript's `Math.round` rounds them up, so without one formula the server's totals and the board's instant totals could differ by $1.
17. **Times** are stored in SQLite as UTC without a zone, and the API sends them with a `Z`.
18. **What a pipeline card is made of.** The card itself is a plain container. The deal's name is a link and also the card's drag handle: Enter follows the link to the deal, and Space picks the card up. The keyboard sensor's activator accepts only Space, and only on that link. The ⋯ button sits beside the link rather than inside it, so no control is nested in another, which axe reports as an error. A pointer drag can start anywhere on the card after 5 px. After a drop, the copy of the card that glides into place lets the pointer through, so the card can be picked up again at once. The whole card shows the focus ring when its link has the focus.
19. **When the server can't be reached.** A fetch that fails, or a 502, 503 or 504, or a 500 that isn't JSON from Vite's proxy, shows the banner in "States". The next request that succeeds hides it.
20. **Won this month's comparison** reads "Up 14% on November" or "Down 12% on November", and "Same as November" when the two months are equal. When nothing was won last month, it reads "Nothing won in November".
21. **Which names the backend answers to.** Listening on `127.0.0.1` doesn't stop a web page from pointing its own name at this computer and then reading the API as its own site (DNS rebinding). The backend uses Starlette's `TrustedHostMiddleware` to answer only requests addressed to `localhost` or `127.0.0.1`, and refuses the rest with a 400. Vite refuses other names by default. Vite's proxy passes on the `localhost:5173` it was asked for, and the pytest client uses `http://localhost`.
22. **A page that fails while it's drawn.** An error boundary, `components/PageErrorBoundary.tsx`, wraps the page area in the app shell. It catches an error thrown while a page is drawn and shows the message in "States", and React logs the error to the console itself. "Try again" draws the page again, and a change of address clears it. Failed loads and saves never reach it: pages, forms and messages show those themselves.
23. **The checks.** `npm run check` runs `scripts/check.mjs`, which runs these in turn through `scripts/steps.mjs`, each even when one before it failed, then `npm test`'s sets. `npm run check:quick` runs the same without `test:e2e`.
    - `check:prettier`: Prettier, with no semicolons, single quotes and lines up to 140 characters. It formats the code and its config, not the documents (`.prettierignore`).
    - `check:eslint`: ESLint with the recommended rules of ESLint, typescript-eslint, React Hooks and jsx-a11y, the last two on `frontend/src`, and `complexity` at 15. Any warning fails it too. typescript-eslint can't read TypeScript 7, so the top-level `typescript` package is TypeScript 6's API (`@typescript/typescript6`), which only the linting uses; the frontend's `tsc` is TypeScript 7. jsx-a11y doesn't list ESLint 10 yet, so an npm override lets it use the installed ESLint.
    - `check:ruff-format` and `check:ruff`: ruff's formatter and its default rules, with lines up to 120 characters and C901 at 15.
    - `check:ty`: ty on `backend/`.
    - `check:citations`: `scripts/check-citations.mjs` reads every file git doesn't ignore, apart from Markdown, the lockfiles (`package-lock.json` and `uv.lock`), `docs/`, `course/` and `community_contributions/`. It fails on a citation of a change's intent or plan, such as "(plan, Decision 4)", "(see intent", "risk 7", "phase 3", "criterion 5", "SC8", `plan.md` or `intent.md`. Once a change is merged those are history and their numbers start again, so code cites this spec's IDs instead (STANDARDS.md 10).
    - `check:gitleaks`: gitleaks over every commit on every branch, then over the files on disk. `.gitleaks.toml` allows the git-ignored `.env`, and the git-ignored folders of installed packages, caches, build output and test reports, which the scan of the disk can't otherwise skip.
    - Coverage: `test:unit` runs Vitest with `--coverage`, and `test:api` runs pytest with `--cov`. Both fail below 80%.
    - `npm run format` runs Prettier and ruff's formatter on everything they check.
24. **The hooks.**
    - **Git's pre-commit hook** runs with lefthook (`lefthook.yml`), which `npm install` installs through the `prepare` script. It formats the staged files with Prettier and ruff's formatter and adds the fixes to the commit. Then it runs, side by side, ESLint and ruff check on the staged files, tsc when frontend code is staged, ty when backend code is staged, and gitleaks on the staged changes. It leaves out the tests, so a commit stays quick. If formatting fails, the checks don't run. `git commit --no-verify` skips the hook.
    - **Claude Code's Stop hook** (`.claude/hooks/check-on-stop.mjs`) checks the work each time the agent finishes a turn, but only what has changed since the checks last passed. After a pass it keeps three fingerprints in `.git/claude-check-quick-passed`: one of the files git doesn't ignore, apart from Markdown, with their contents; one of the Markdown files; and one of the commits that HEAD, the branches, the remote branches and the tags point to. If the first differs, it runs `npm run check:quick`. If only the Markdown's or the commits' differs, as after editing the docs, a fetch, a merge or a commit, it runs `npm run check:gitleaks` alone, since gitleaks is the only check that reads them: Prettier skips Markdown, and no code reads it. If none differs, it runs nothing, so a push or a renamed remote costs no run. The date isn't part of any fingerprint, so a turn that changes only the docs on a new day doesn't run every test; a test that starts failing because the date moved shows up at the next change to the code, at `npm run check`, or in CI. While it runs, Claude Code shows "Running the checks if needed", whichever it runs. If a step fails, it blocks the stop and sends the agent each failing step's output, up to its last 150 lines, and the summary. It blocks only once in a row: the stop after a block runs the checks again but always goes through, and if they still fail it tells the user which steps failed.
    - **Claude Code's PreToolUse hook** (`.claude/hooks/protect-env.mjs`) refuses an Edit, Write or NotebookEdit to any file named `.env`, and any Bash or PowerShell command that names one, since a shell command can change a file in too many ways to tell an edit from a read. It goes by name, so a script that builds the name itself isn't caught, and a harmless command that mentions `.env` is refused too. Reading `.env` is denied by a permission rule in the same settings.
25. **CI.** `.github/workflows/ci.yml` runs one job, `check`, on GitHub's Ubuntu runner on every push to any branch. It uses no secrets and reads the repository only.
    - It fetches every commit on every branch, installs gitleaks 8.30.1 after checking its download against a pinned SHA-256, and runs `npm run check:gitleaks` with the runner's own npm, before anything else is installed, so a leaked secret fails the run within a minute.
    - Then it installs Node 26 with npm's cache, and the latest uv with `astral-sh/setup-uv`, which has no major version tags, so the workflow names its full version. `npm ci` and `uv sync` install the packages, and `npm run check:quick` runs every check and test but the end-to-end tests, gitleaks included again.
    - The end-to-end tests are left out, because on GitHub's small runner they took most of each run. They run on the developer's machine in `npm run check`, which AGENTS.md asks for before a piece of work is called finished. So CI needs no browser and uploads no Playwright report.
26. **Where dark mode is kept, and drawing it dark from the start.** The choice belongs to the browser, not the data, so it's kept in `localStorage` under `accountable-theme`. Only `dark` means dark: a missing or unknown value is light.
    - A short script in `index.html`'s `<head>` reads it before anything is drawn and, for dark, sets `data-theme="dark"` and `color-scheme: dark` on `<html>`. It holds no colours, so they all stay in the tokens.
    - `lib/theme.ts` uses the same key. `setTheme` saves the choice and sets or removes the attribute, and `useTheme` reads it through `useSyncExternalStore`, with no context or effect.
    - The attribute sits on `<html>`, so the dialogs, menus, tooltips and toasts that Radix draws outside the app follow the mode too, and `color-scheme` makes the browser's own date pickers, dropdown lists and scrollbars match.
    - If the browser blocks site data, reading and saving throw. The page then starts light, the switch still changes the mode until a reload, and a line under the switch says why the choice isn't kept.
27. **Chart colours.** Recharts draws SVG with the colours it's given. It gets them as `var(--token)` strings, such as `var(--primary)`, so the browser works them out and the charts repaint when the mode changes. Nothing reads a token's value in JavaScript.
28. **Subagents.** Two project subagents in `.claude/agents/` run on Sonnet, report what they find and change nothing.
    - **reviewer** reviews a branch against `main` with `docs/REVIEW.md`. It reads AGENTS.md, this spec, `docs/STANDARDS.md` and the change's own folder, makes each of the policy's passes, and reports its findings by severity: Important, then other findings, then at most five nits. It has Read, Grep, Glob and Bash.
    - Claude Code can't limit a subagent's Bash to some commands through its tool list, so a PreToolUse hook in the reviewer's file, `.claude/hooks/reviewer-read-only.mjs`, lets through only commands that read: git's reading commands, and grep, rg, find, ls, cat and the like, alone or in pipes and lists. It refuses any other command, and anything that could run another command or write a file, such as `$( )`, `>` into a file, `find -exec` or `git branch -D`, and tells the reviewer why. If the hook itself fails, it refuses. Claude Code runs a project subagent's hooks only once the folder is trusted.
    - **ui-check** checks the running app at `http://localhost:5173` with the Playwright MCP server (`.mcp.json`), with the brand skill loaded. At 1280 × 800 it opens each page, a record page of each kind, the Add deal dialog, the search and a card menu, first in light mode and then in dark mode. It takes a screenshot of each in `.playwright-mcp/ui-check/`, which git ignores, checks it against the brand skill and this spec's visual design, and reports what's broken, then what's off-brand. It changes no data and leaves the browser in light mode.
    - ui-check has Read, Grep, Glob and the Playwright tools, apart from `browser_run_code_unsafe`, which runs any code. It has no Bash, so it can't start the app or change the code: if the app isn't running, it says so.

### Visual design

The brand guidelines come first. The look follows Mockup C, Spotlight (see "What the mockups decide").

#### Colour

| Token | Value | Use |
|---|---|---|
| `--page` | `#F0F4F5` | Page background |
| `--panel` | `#FFFFFF` | Panels, cards, dialogs, tables |
| `--ink` | Midnight `#073B4C` | All text and icons on light backgrounds (12.08:1 on white) |
| `--ink-muted` | `#4D737F` | Secondary text, such as labels, metadata and empty states (5.15:1 on white, 4.65:1 on the page) |
| `--ink-on-dark` | Sea Mist `#CDD8DB` | Text on Midnight, in the dashboard's hero panel (8.30:1) |
| `--hero` | Midnight `#073B4C` | The dashboard's hero panel, in both modes |
| `--inverse` / `--on-inverse` | Midnight / white `#FFFFFF` | Surfaces in the opposite colour, with their text: the selected filter, stage and activity type, toasts, the icon buttons' tooltips and the skip link (12.08:1) |
| `--on-primary` | Midnight `#073B4C` | Text on Sea Green, in both modes (6.40:1) |
| `--on-strong` | white `#FFFFFF` | Text on the strong fills, `--raspberry-strong` and `--cerulean-strong`, in both modes (5.02:1) |
| `--link` | `--cerulean-strong` `#0F789B` | Links (5.02:1 on white) |
| `--danger-text` | `--raspberry-strong` `#C63B5C` | Red text and outlines: form errors and the Delete buttons' text |
| `--ink-on-dark-muted` | `#9FB4BA` | Labels and secondary text on Midnight (5.58:1) |
| `--primary` | Sea Green `#06D6A0` | Primary buttons and the active nav item, with Midnight text (6.40:1); the New stage |
| `--primary-text` | `#047E5E` | Sea Green as text or a thin line on light backgrounds (5.06:1) |
| `--marigold` / `--marigold-text` | `#FFC145` / `#8C6A26` | The Qualified stage and the Qualified status |
| `--coral` / `--coral-text` | `#F78C6B` / `#A35C47` | The Negotiation stage |
| `--cerulean` / `--cerulean-strong` | `#118AB2` / `#0F789B` | Information, the Proposal stage, links and the focus ring (`--cerulean-strong`) |
| `--raspberry` / `--raspberry-strong` | `#EF476F` / `#C63B5C` | Alerts only: the Late and Overdue badges, Delete buttons and errors. White text goes on `--raspberry-strong` (5.02:1). |
| Tints | Sea Green `#D2F8EE`, Marigold `#FFF4DE`, Coral `#FEEAE4`, Cerulean `#D4EAF1`, Raspberry `#FCDEE5` | Badge and highlight backgrounds and the open stages' pipeline columns, always with Midnight text (at least 9.6:1) |
| `--column-closed` | `#E3EAEC` | The Won and Lost pipeline columns, with Midnight text (9.92:1) |
| `--neutral-mark` | `#6B8590` | The Lost stage, field outlines and inactive icons (3.90:1 on white) |
| `--divider` | `#E1E8EA` | Lines between table rows and list items, inside panels only |

- **Darker shades for small text.** White text on the brand's Cerulean has a contrast of 3.96:1, and on Raspberry 3.62:1, where normal-size text needs 4.5:1. So where Cerulean or Raspberry sits behind small text, as on a Delete button or a Late badge, the darker `--cerulean-strong` or `--raspberry-strong` is used, both 5.02:1 with white. The brand's own shades stay for icons, chart marks and large text. Sea Green, Marigold and Coral have darker shades for text for the same reason.
- **Stages:** each stage shows a small marker next to its name. New, Qualified, Proposal and Negotiation have a dot in Sea Green, Marigold, Cerulean and Coral. Won has a Midnight tick and Lost a grey cross. Charts use the same colours, with 2 px white gaps between segments.
  - There are six stages and five brand colours. Raspberry means "alert", so it isn't a stage colour.
  - Cerulean comes third so that Marigold and Coral, which are too alike to tell apart side by side (ΔE 14.5, where at least 15 is needed), are never next to each other. This order passes the colour-blindness check.
  - Won and Lost aren't open stages, so they have a tick and a cross instead of a colour.
  - Marigold is too light for thin lines on white, so every coloured mark on the dashboard also has a text label, and every chart can be shown as a table.
- **Contact statuses:** these are pills with Midnight text: Lead on the Cerulean tint, Qualified on the Marigold tint and Customer on the Sea Green tint.
- **Late and Overdue:** a pill in `--raspberry-strong` with white text and a clock icon.
- **Not allowed:** gradients, a coloured stripe on one edge of a card or panel, and a line along the top of the page or under the top bar. These are the brand's "avoid" list, and they rule out the usual stage stripe down a card's left edge.

**Dark mode** (GEN-6) follows the brand's dark surfaces: a dark teal page, black panels and cards, and Sea Mist text. Each token below has a second value in the `:root[data-theme='dark']` block of `tokens.css`. The ratios are on black, and on the page where it's lower.

| Token | Dark value | Use |
|---|---|---|
| `--page` | `#04232E` | Page background |
| `--panel` | black `#000000` | Panels, cards, dialogs, tables and menus |
| `--ink` | Sea Mist `#CDD8DB` | Text and icons (14.44:1, 11.24:1 on the page) |
| `--ink-muted` | `#8FA9B1` | Secondary text (8.48:1, 6.60:1 on the page) |
| `--inverse` / `--on-inverse` | Sea Mist / Midnight | The selected filter, stage and activity type, toasts, the icon buttons' tooltips and the skip link (8.30:1) |
| `--primary-text` / `--marigold-text` / `--coral-text` | `#3EDCB2` / `#FFCF6E` / `#F9A184` | The brand's colours, lightened for text and thin lines (at least 8.14:1 on the page) |
| `--link` | `#5BBDE0` | Links (7.63:1 on the page) |
| `--danger-text` | `#F5849E` | Red text and outlines (6.75:1 on the page) |
| Tints | Sea Green `#0D4036`, Marigold `#40341A`, Coral `#442A23`, Cerulean `#0F3A4D`, Raspberry `#4A1D2D` | Badges and the open stages' pipeline columns, with Sea Mist text (at least 8.01:1) |
| `--column-closed` | `#163843` | The Won and Lost pipeline columns (8.59:1) |
| `--neutral-mark` | `#748E98` | The Lost stage, field outlines and inactive icons (4.72:1 on the page) |
| `--divider` | `#1B3A44` | Lines between table rows and list items |

- **The same in both modes:** the brand's five colours and their strong shades as fills, white on the strong fills, Midnight on Sea Green, and the hero. The hero stays Midnight with Sea Mist text, and on the darker page it reads as a raised panel. So the revenue chart looks the same in both modes.
- **Marks:** Won's tick is in `--ink`, so Midnight in light mode and Sea Mist in dark. A ticked checkbox is Sea Green with a Midnight tick. In the open pipeline's legend, the Midnight key for expected revenue sits on a grey chip, so that it shows on black.
- **Depth:** shadows are based on black. Floating menus and tooltips also get a faint Sea Mist ring, because a shadow doesn't show on black. The dialog backdrop is the page's colour at 75%, so a black dialog stands out from it as a panel does.
- **The browser's own controls:** `color-scheme: dark` makes the date pickers, dropdown lists and scrollbars dark, and the dropdown carets are Sea Mist.
- **Checked by a test:** `styles/tokens.test.ts` checks every text pair at 4.5:1 in both modes, and the field outlines, icons, chart marks and focus rings at 3:1 in dark mode. It also checks that every colour token has a dark value, unless it's on a short list of tokens that are the same in both modes.

#### Type

All three fonts are bundled through the Fontsource packages, so they work without an internet connection.

| Style | Font | Size and line height | Weight |
|---|---|---|---|
| Page title | Instrument Sans | 28 / 34 | 600 |
| Panel title | Instrument Sans | 16 / 22 | 600 |
| Body and table text | Instrument Sans | 14 / 20 | 400 |
| Labels and metadata | Instrument Sans | 12 / 16 | 500 |
| Headline figures (the hero's four figures) | JetBrains Mono | 32 / 38 | 500 |
| Chart panel headline figures | JetBrains Mono | 24 / 30 | 500 |
| A card's value | JetBrains Mono | 18 / 24 | 500 |
| Money, counts, percentages and dates in tables and cards | JetBrains Mono, tabular | 13 / 20 | 400–500 |
| Accent: the dashboard's date line ("Tuesday, December 15"), the pipeline's line above its title and empty states | Instrument Serif | 20 / 26 | 400 |

Numbers are right-aligned in tables, so the digits line up.

#### Shape, spacing and depth

- **Spacing:** a 4 px grid. Panels have 28 px padding and 24 px gaps between them, the dashboard's hero has 32 px padding, and content has 32 px margins.
- **Corners:** 12 px on panels, 10 px on cards and 16 px on dialogs. Pills and buttons have 8 px corners, or full corners for pills.
- **Panels:** no outline. Panels stand out from the page by colour alone, with at most a very soft shadow. Dialogs have a clear shadow over a Midnight backdrop at 40% opacity. Dark mode's are described under "Colour".
- **Click targets:** at least 24 × 24 px (WCAG 2.2). Table rows are 44 px tall.

#### Layout

- **Sidebar:** 232 px wide, on the page background with no panel. It has the "Accountable" wordmark set in Instrument Sans, then the five pages, each with an icon and its name. The open page is a white pill with a very soft shadow and its icon in `--primary-text`; in dark mode the pill is black. At its foot, below the page links, a moon icon, the label "Dark mode" and a switch, which is Sea Green when on (NAV-4).
- **Top bar:** across the content area. It holds the global search field ("Search organizations, contacts and deals", with a Ctrl+K or ⌘K hint).
- **Content:** fluid, on a 12-column grid with 24 px gaps. At 1280 px the content area is about 984 px wide.

#### Screens

- **Dashboard,** as in Mockup C:
  1. A header: today's date in Instrument Serif, above "Dashboard".
  2. A Midnight hero panel across all 12 columns, with 16 px corners:
     - the four figures (DASH-1) in a row, in Sea Mist with their labels in `--ink-on-dark-muted`; "Up 14%" is in Sea Green with an arrow
     - a faint rule, then revenue won: its title, headline figure, summary and "Show as table" on the left (240 px), and the line chart on the right, a Sea Green line with a 14% wash
  3. Follow-ups (7 columns) beside Open pipeline by stage (5 columns).
     - Each follow-up has a date block (on the Raspberry tint when overdue, the Sea Green tint when due today and the page colour otherwise), its description, its type, record and organization, an Overdue or Today pill and a "Mark done" button. A long list scrolls inside its panel.
     - Open pipeline by stage has a bullet bar for each stage: the value in the stage's colour on a page-coloured track, with a thin Midnight bar inside it for the expected revenue, and a legend for the two. Each row also shows the stage's name, count, value and expected revenue. A footer gives the number of late deals and links to the pipeline.
  4. Deals won (bar chart, 5 columns, bars in `--primary-text`) beside the funnel (7 columns: centred bars in the stage colours, joined by bands that say what share carried on, with the stage on the left and the value on the right).
  5. Recent activity across all 12 columns, in two columns of five. Stage changes show the stages' markers.

  Each chart panel has:
  - a title that names the measure and the period, such as "Revenue won, last 12 months"
  - a headline figure
  - the chart itself
  - a "Show as table" button

  Charts have 2 px lines, 4 px rounded bar ends, quiet grid lines, a tooltip on hover and keyboard focus, and no legend for a single series.
- **Pipeline.**
  - A header with "Open deals and the last 30 days" in Instrument Serif, above "Pipeline". On the right are the board totals as three labelled figures, Open value, Open deals and Expected revenue, then the "Add deal" button.
  - Six columns 264 px wide, each filling the window's height and scrolling on its own. The board scrolls sideways at 1280 px.
  - Each column is a panel tinted with its stage's colour, and Won and Lost use `--column-closed`. Text on a column is always Midnight, because `--ink-muted` falls below 4.5:1 on some of the tints.
  - Each column's header has its marker, name, count, total value and expected revenue, and an "Add deal" text button. Won and Lost say "Closed in the last 30 days".
  - Each card is white. Its value comes first, then the deal's name and organization, a Late pill or a "35% probability" chip where they apply, and a footer with the main contact's initials and name and the close date.
  - While a card is dragged it lifts with a shadow, a gap shows where it will land, and the column under it is highlighted.
  - Each card has a menu (⋯) with Open, Edit, a "Move to" group listing the other stages with their markers, and "Delete deal" in `--raspberry-strong`. The menu isn't modal, so the board isn't restyled when it closes.
- **Tables.**
  - A header with the title and the count.
  - A toolbar with the search box, the status filter on Contacts or the stage filter on Deals as a row of buttons with counts, and the Add button on the right.
  - The table sits in a panel with headings that stay in view.
  - Edit and Delete are icon buttons on every row, always visible in muted ink, each with a name for screen readers and a tooltip.
- **Record pages.**
  - A "Back to Contacts" link, then the name as the page title, a short line of key facts (such as job title, organization and status badge) and the Edit and Delete buttons.
  - Below, a left column (360 px) with a Details panel and panels for the linked records, and on the right the timeline, with the "Log activity" form at its top.
  - A deal's page has the stage control: a row of six stage buttons with their markers, as one radio group (Decision 9).
  - The form has the type (Note, Call, Email or Meeting), the description, when it happened and the follow-up date. Ctrl+Enter saves it.
- **Timeline entries.** Each entry shows:
  - an icon for its type: note, call, email, meeting, stage change or status change
  - the description
  - when it happened
  - the record it's about, where that's needed (TL-3)
  - a follow-up chip with a Done checkbox
  - Edit and Delete for logged activities
- **Forms.** New and edited records open in a dialog.
  - Labels are always visible, and required fields are marked "Required".
  - Errors appear under the field, and saving moves the focus to the first one.
  - The primary button names the action: "Add contact" or "Save".
  - Dropdowns draw their own caret, a chevron in `--ink` (`--ink-muted` when disabled), 12 px in from the right edge like a date field's calendar icon, so it looks the same in every browser. With a forced-colours theme, such as Windows' contrast themes, the browser's own caret comes back.
- **Delete dialog.** For example:
  - Title: "Delete Northwind Traders?"
  - Body: "This also deletes its 3 deals and their 14 activities. Its 5 contacts stay, without an organization. You can't undo this."
  - Buttons: Cancel, which has the focus at first, and "Delete organization" in `--raspberry-strong`.
  - A line with a count of zero is left out.

#### States

- **Loading:** grey shapes the size of the content, shown only if loading takes more than 300 ms.
- **Empty:** "No deals yet." with the Add button. "No contacts match "smith"." A timeline: "Nothing logged yet." A chart with no data shows its zero line and says so.
- **Saved:** a short message in the corner with a tick, such as "Contact added" or "Deal deleted", which screen readers also announce. It goes after 5 seconds.
- **Failed:** a change that couldn't be saved, such as a pipeline move, shows its message in the same corner as an error, with an alert icon. Screen readers announce it at once, and it stays for 8 seconds.
- **Can't reach the server:** a banner reads "Accountable has stopped running. Start it again with npm run dev, then refresh this page." (Decision 19)
- **A page that fails while it's drawn:** the page area shows "This page couldn't be shown" and "Something went wrong while showing it. Try again, or go to another page.", with a "Try again" button and a link to the dashboard. The sidebar and the search keep working, and going to another page clears it (Decision 22).

#### Words and formats

- **Tone:** plain business English, short labels, no exclamation marks and no jargon.
  - The stages are New, Qualified, Proposal, Negotiation, Won and Lost. The statuses are Lead, Qualified and Customer, and the activity types Note, Call, Email and Meeting.
  - Buttons say what they do: "Add deal", "Log activity", "Mark done", "Delete contact".
  - Error messages say what to do: "Enter a name.", "Enter an email like name@company.com.", "Another contact already uses this email: Dana Ortiz." Decision 4 lists them all.
- **Money:** `$48,500`. Chart axes may shorten it to `$50K` or `$1.2M`. Tiles, tables and cards always show the full amount.
- **Dates:** the month is written as a word, so nothing is ambiguous: "Dec 15, 2026", or "Dec 15" in the current year. Times look like "3:30 PM". Recent activity uses "2 hours ago" for the last 24 hours and dates after that, with the full date in a tooltip.
- **Counts:** "1 deal", "3 deals". **Percentages:** "25%".

### Accessibility design

- **Focus:** a 2 px ring in `--cerulean-strong` with a 2 px gap, which has at least 3:1 against white and the page. On a Midnight surface it's Sea Green. In dark mode it's a lighter Cerulean, `#5BBDE0` (7.63:1 on the page, 9.80:1 on black), stays Sea Green on the hero, and is the page's colour on Sea Mist surfaces such as a toast (11.24:1).
- **Pipeline:**
  - The deal's name on each card is a link and the card's drag handle (Decision 18): Enter opens the deal, and Space picks the card up.
  - dnd-kit's keyboard sensor starts on Space only, so that Enter isn't taken. The arrow keys then move between columns and places, Space drops and Escape cancels.
  - Announcements read like this: "Picked up Northwind renewal. Proposal, position 3 of 12."
  - The card menu's "Move to" list is a second way to move a card, for anyone who finds that easier.
- **Tables:** real `<table>` markup. Sortable headings are buttons with `aria-sort`, and the search box and filter have labels.
- **Charts:** Recharts' accessibility layer lets the keyboard step through the points. Each chart has a one-line summary, such as "Revenue won rose from $62,000 in January to $118,000 in December", and a table view.
- **Motion:** with "reduce motion" turned on, there are no animations except the drag itself.

### Sample data design

- **Code:** a generator in `backend/accountable/seed/` with a fixed random seed, so that the sample data is the same each time apart from its dates.
  - Every date is set relative to the day it runs.
  - It writes through the same rules as the API, so the history is consistent: stage events follow each deal's path, `furthest_stage` matches it, and the main contacts of won deals are customers.
- **Size and mix:**
  - About 25 organizations across at least 8 industries. The names are made up, and none of them is a real company.
  - About 80 contacts: roughly half leads, a quarter qualified and a quarter customers.
  - About 60 deals:
    - about 30 open, spread across the four stages, with close dates over the next 4 months, 3 or 4 of them late
    - about 20 won and 10 lost, spread over the past 12 months, with at least 4 won and 2 lost in the last 30 days
  - About 200 activities over the past 12 months, a mix of all four types, with 5 to 7 follow-ups due in the next 7 days and 3 or 4 overdue.
  - Deal names fit the business, such as "Annual platform subscription", "Onboarding package" or "Premium support renewal", with values from $5,000 to $150,000.
- **Large data:** `--size large` makes 1,000 organizations, 3,000 contacts, 2,000 deals (about 400 of them open) and 10,000 activities with the same generator. Only the speed tests use it, in the tests' database.
- **Reset:** `npm run seed` empties the tables and refills them in one transaction, so a running app keeps working.

### Commands

- **`npm run dev`** runs `scripts/dev.mjs`, which uses only what comes with Node:
  1. It checks that Node is 24 or later and that uv is installed, and if one is missing, explains how to install it.
  2. It runs `npm install` if packages are missing, and `uv sync`.
  3. It starts the backend and Vite, and opens the browser at the dashboard once the app answers.
  4. Ctrl+C stops both.
- **`npm run seed`** runs the seed command with uv. It names the database file it's about to replace, then asks "This replaces all your data with the sample data. Type yes to continue:", and anything other than `yes` cancels. `--yes` skips the question, for scripts, and `--size large` loads the large data.
- **`npm test`** runs the type check, Vitest, pytest and Playwright in turn, each even when one before it failed, and fails if any of them fails (Decision 15). `npm run test:types`, `test:unit`, `test:api` and `test:e2e` run one set each.
- **`npm run check`** runs the formatting, lint, complexity, type, citation and secrets checks, then `npm test`, and fails if any step fails. `npm run check:quick` leaves out the end-to-end tests, and `npm run format` fixes the formatting (Decision 23).
- **`git commit`** formats the staged files, then runs the lint, type and secrets checks on them, through lefthook's pre-commit hook (Decision 24).
- **The database's location** can be changed with the `ACCOUNTABLE_DB_PATH` variable. The tests use it to keep their own database.

### Testing

Tests sit beside what they test: `name.test.ts` or `name.test.tsx` for Vitest, `backend/tests/` for pytest, and one spec file per area in `e2e/` for Playwright.

- **pytest:**
  - BR-1 in every case, including reopening a deal and a deal won without a main contact
  - probabilities set by hand, and refused on Won and Lost
  - the main contact rule
  - each delete rule and its counts
  - the timeline rollups
  - each dashboard figure and the funnel
  - validation and duplicates
  - the names the backend answers to
  - the seed: relative dates, at least one of every case DATA-4 asks for, and consistent history
- **Vitest:**
  - formatting money and dates
  - the pipeline totals, with the same rounding cases as pytest
  - sorting, searching and filtering a table
  - form errors
  - the components with behaviour of their own, such as the pipeline card and the follow-ups
  - the colour mode and its switch, including a browser that blocks site data
  - the tokens: contrast in both modes, a dark value for every colour, and no colour written outside `tokens.css`
- **Playwright, in the installed Chrome:**
  - every section and action, including moving a card by dragging and by keyboard
  - changes surviving a refresh and a server restart
  - the delete dialogs
  - the reset prompt
  - the speed targets with the large data set
  - axe on every page, the dialogs, the search, the chart tables and the card menu, and the focus visible on every control, in light and dark mode (Decision 12)
  - dark mode: the switch on every section, the choice remembered after a reload and after `npm run seed`, a dark page dark before the app's script runs, and each browser keeping its own choice
  - no errors in the console: any test fails if the browser logs one
- **Coverage:** Vitest and pytest each fail below 80% coverage. Vitest counts statements, branches, functions and lines in `frontend/src`, apart from the tests themselves; pytest counts lines and branches in `backend/accountable` (Decision 23).
- **Your data is safe:** the pytest and end-to-end setups refuse to start unless the database is in a temporary folder. The end-to-end tests run one at a time on their own ports (Decision 13).
- **Speed** is measured on the dev server, which is what users run. The speed tests visit each page once before measuring, measure inside the page from the action to the change on screen, and take the middle of three tries.
- **By hand:** passing tests is necessary, but it isn't enough. What a change touches is also used in a real browser the way a salesperson would, with each screen checked by eye in light and dark mode and no errors in the console, in current Chrome, Edge, Firefox and Safari. Pipeline moves are also tried with a screen reader.

### What the mockups decide

The look follows **Mockup C, Spotlight** (`docs/mockups/c-spotlight.html`, with its screenshots beside it), chosen from three mockups of the dashboard and the pipeline that `docs/mockups/README.md` compares. The colour, type, layout and screen sections above match it. It settles these:

- **Sidebar:** light, on the page background with no panel.
- **Density:** roomy, with a Midnight hero at the top of the dashboard.
- **Charts and the pipeline visual:** a Sea Green revenue line on Midnight, deals won as green bars, the open pipeline as bullet bars with expected revenue inside the value, and a centred funnel.
- **Cards:** white, with the value first.
- **Board columns:** panels tinted with their stage's colour.
- **Follow-ups:** second on the dashboard, straight under the hero, with a "Mark done" button on each.

The reasons:

- The dashboard is meant to be visually stunning. C's hero gives the four figures and the revenue trend the most weight, and it's the most distinctive of the three while keeping to the brand.
- Follow-ups come before the charts, so what needs doing today is the first thing below the figures.
- The tinted columns show each card's stage at a glance, without the coloured stripe the brand rules out.
- Cards that lead with their value suit a board whose totals are about money.

### Later

Planned but not built: sign-in, several people sharing the same data, a record of who did what, and making Accountable available beyond the computer it runs on. `docs/TECH_STACK.md` says Supabase will provide sign-in and the database, and the app will be deployed to Render. Nothing in this design gets in their way:

- organizations, contacts, deals and activities all have `created_at` and `updated_at`
- all the data goes through `/api`
- only `db.py` knows the database is SQLite
