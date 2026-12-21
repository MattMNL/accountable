# Spec: Accountable

This spec describes Accountable as it stands today: the problem it solves, what it does and how it's built. It's the one description of the whole product. This file is its summary, with an index of the files in `docs/specs/`, which hold the detail. A change brings the files it affects up to date, so that once the change is merged, the spec describes the product with that change in it. The stack is in `docs/TECH_STACK.md`. The look follows the brand skill (`.claude/skills/brand`), which comes before any general design guidance.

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

## Index

The detail is in one file per area of the product, such as deals or the dashboard, and one for each concern that runs across them, such as the visual design or the tests. Each ID is defined in one file, listed here.

| File | What it covers | Its IDs |
|---|---|---|
| [general.md](specs/general.md) | Where it runs, saving, browsers and money; navigation and the page layout; what dates mean; record pages; loading, empty and error states; speed | GEN-1 to GEN-5, NAV-1 to NAV-3, PERF-1, BR-3, detail 6, Decisions 2, 6, 19 and 22 |
| [dark-mode.md](specs/dark-mode.md) | Dark mode: the switch, where the choice is kept, and drawing a page dark from the start | GEN-6, NAV-4, Decision 26 |
| [tables.md](specs/tables.md) | Tables and forms: the Organizations, Contacts and Deals tables, their search, sort and filters, the forms, duplicates and the error messages | TBL-1 to TBL-6, detail 18, Decisions 4 and 11 |
| [organizations.md](specs/organizations.md) | What an organization has, its table and page, and the industries | ORG-1 to ORG-3, detail 19 |
| [contacts.md](specs/contacts.md) | What a contact has, their name and status, status changes, their table and page | CON-1 to CON-3, BR-5, details 16 and 17 |
| [deals.md](specs/deals.md) | What a deal has, stages and probabilities, close dates, the main contact, every stage change, its table and page | DEAL-1 to DEAL-8, BR-1, BR-2, BR-4, details 1 to 5 and 25, Decisions 5 and 9 |
| [pipeline.md](specs/pipeline.md) | The board: its columns and cards, moving cards by dragging and by keyboard, and the totals | PIPE-1 to PIPE-7, PERF-3, details 7 and 8, Decisions 1, 16 and 18 |
| [activities.md](specs/activities.md) | Activities and timelines: logging activities, follow-ups, timeline entries, stage and status changes, and what each timeline holds | ACT-1 to ACT-3, TL-1 to TL-4, BR-6, details 9 to 13 and 15, Decision 7 |
| [dashboard.md](specs/dashboard.md) | The four figures, the charts, the funnel, follow-ups and recent activity | DASH-1 to DASH-8, BR-7, details 14 and 21, Decisions 8, 10 and 20 |
| [search.md](specs/search.md) | The top bar's search, and what each search matches | SRCH-1, PERF-2, detail 20 |
| [deleting.md](specs/deleting.md) | What each delete does, and the delete dialog | DEL-1, DEL-2 |
| [data.md](specs/data.md) | Data, commands and sample data: the database, its indexes and settings, times, the sample data, `npm run dev` and `npm run seed` | DATA-1 to DATA-4, RUN-1, details 22 to 24, Decisions 3, 14 and 17 |
| [accessibility.md](specs/accessibility.md) | Keyboard, focus, contrast, colour, dialogs, charts and motion, and how they're checked | A11Y-1 to A11Y-6, Decision 12 |
| [architecture.md](specs/architecture.md) | How it's built: the architecture, the repository layout, the API and the frontend's libraries | Decision 21 |
| [visual-design.md](specs/visual-design.md) | Colour in light and dark mode, type, shape and spacing, words and formats, styling, and what the mockups decide | Decision 27 |
| [harness.md](specs/harness.md) | Tests, checks, hooks, CI and the subagents | Decisions 13, 15, 23, 24, 25 and 28 |

## IDs

- **Requirements:** each requirement has an ID, such as DEAL-4, so that the code, the tests and each change's plan can refer to it.
- **Rules in detail:** these settle the finer points of how Accountable behaves. The requirements include each one, and the code cites them by number, such as "detail 17".
- **Business rules:** BR-1 to BR-7, such as "BR-1, a stage change".
- **Decisions:** these settle finer points of the design. The code cites them by number, such as "Decision 16".
- Details and decisions are numbered across the whole spec, not per file. A new one takes the next number after the highest in the index, goes in the file of its area, and is added to the index.

## Later

Planned but not built: sign-in, several people sharing the same data, a record of who did what, and making Accountable available beyond the computer it runs on. `docs/TECH_STACK.md` says Supabase will provide sign-in and the database, and the app will be deployed to Render. Nothing in this design gets in their way:

- organizations, contacts, deals and activities all have `created_at` and `updated_at`
- all the data goes through `/api`
- only `db.py` knows the database is SQLite
