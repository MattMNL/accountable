# Spec: Accountable

This spec describes Accountable as it stands today: the problem it solves, what it does and how it's built. It's the one description of the whole product. This file is its summary, with an index of the files in `docs/specs/`, which hold the detail. A change brings the files it affects up to date, so that once the change is merged, the spec describes the product with that change in it. The stack is in `docs/TECH_STACK.md`. The look follows the brand skill (`.claude/skills/brand`), which comes before any general design guidance.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next. Prices live in people's heads and old emails, so the same thing gets quoted at different prices.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM, with a price list, for a small team, who share it on the web, on their computers, tablets and phones. Think of it as a private Salesforce that does the everyday CRM essentials really well, in English, Dutch or Spanish. It feels sharp, modern and professional, and it's a pleasure to use.

**Who it's for.** The sales team of a small business that sells B2B software and services to companies in many industries. They use Accountable every day, each signed in as themselves, and aren't technical. No other systems are involved yet.

**What it does.**

- **Sign-in** with an email and password, through Supabase. People are added in Supabase's dashboard, and everyone works on the same data.
- **Who did what**: each record shows who added it and who last changed it, and each timeline entry who made it.
- **Dashboard**, the landing page: how sales are going at a glance, and the follow-ups that need doing.
- **Pipeline**: the open deals, and the deals closed in the last 30 days, as cards on a board with one column per stage. Moving a card changes the deal's stage.
- **Deals**, **Contacts** and **Organizations**: a table of each, and a page for each record with its linked records and a timeline of everything that has happened.
- **Products**: the price list. Each product has a name, a description and a unit price in dollars and cents. One that's no longer sold is archived, which hides it, and can be restored.
- **On a phone and a tablet**, everything the computer has, laid out to suit: tabs at the bottom of a phone, cards in place of the tables, and the pipeline one stage at a time on a phone.
- A search in the top bar finds organizations, contacts, deals and products from any page.
- Activities (notes, calls, emails and meetings) are logged on contacts and deals, and a follow-up date turns one into a task on the dashboard.
- **Settings**: the company's own details for its documents, such as its name and address, its sales tax, its payment terms and the prefixes for quote and invoice numbers. Anyone on the team can change them, and the page shows who did last.
- Realistic sample data, for a business selling B2B software and services, makes every screen look alive the first time it starts. `npm run empty` clears it from a local database, so you can start with your own.
- **In English, Dutch and Spanish**: everything Accountable says, with dates, numbers and money written each language's way. Everyone works on the same data, and what people typed stays as they wrote it.
- A menu under your initials, with your name and email, the theme, the language, the Settings page and signing out. The theme is Light, Dark or System, and the language English, Dutch, Spanish or System. Both are remembered in the browser. System, the default for both, follows the device's theme and the browser's language. The sign-in screen has the language too.
- It runs on Render's free plan, with the data in Postgres on Supabase. On a computer, `npm run dev` uses Supabase too, and `npm run dev:local` runs on a local SQLite file, signed in as a built-in test user, for the tests and for working offline.

**Not included.** Quotes and invoices, which will use the products and the company's settings; a logo in the settings, or more than one tax rate; roles and permissions, as everyone can do everything; signing up, signing in with Google or a magic link, and resetting a password; moving the data from a local SQLite file to Supabase; seeing another person's changes without refreshing; an app to install from an app store, or working offline on a phone; AI features; email, calendar or phone integrations; currencies other than US dollars; using products on deals; stock levels, categories, units of measure or variants of a product; prices per customer, or discounts; languages other than English, Dutch and Spanish; choosing a language by where someone is; keeping someone's language with their account, so that it follows them to another device; translating what people typed; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data; undo after a delete; selecting several rows at once; archiving anything but products; and any history beyond the timelines. "Later", at the end, says which of these are planned.

## Index

The detail is in one file per area of the product, such as deals or the dashboard, and one for each concern that runs across them, such as the visual design or the tests. Each ID is defined in one file, listed here. The spec quotes the app's English text; [language.md](specs/language.md) has the main terms in Dutch and Spanish.

| File | What it covers | Its IDs |
|---|---|---|
| [sign-in.md](specs/sign-in.md) | Signing in, the two modes, people, and who added, changed or made each record and change | AUTH-1 to AUTH-6, WHO-1, WHO-2, details 26 and 27, Decisions 29 to 32 |
| [general.md](specs/general.md) | Where it runs, saving and money; navigation and the page layout; what dates mean; record pages; loading, empty and error states; speed | GEN-1, GEN-2, GEN-4, GEN-5, NAV-1 to NAV-3, PERF-1, PERF-4, BR-3, detail 6, Decisions 2, 6, 19 and 22 |
| [screen-sizes.md](specs/screen-sizes.md) | Phone, tablet and desktop: which layout a window gets, the browsers, what the layouts share, and touch | GEN-3, GEN-7, Decision 38 |
| [theme.md](specs/theme.md) | The theme and the user menu: Light, Dark or System, where the choice is kept, drawing a page dark from the start, and the menu under your initials | GEN-6, NAV-4, Decision 26 |
| [language.md](specs/language.md) | English, Dutch and Spanish: choosing one, what's translated and what isn't, the main terms, the catalogues, the server's messages, formats, reading typed amounts, and adding a language | LANG-1 to LANG-5, details 28 and 29, Decisions 41 to 44 |
| [settings.md](specs/settings.md) | The company's settings: what they hold, the page and its messages, blank or 0, reading a typed tax rate, and what a database starts with | SET-1 to SET-5, details 31 and 32, Decisions 50 to 52 |
| [tables.md](specs/tables.md) | Tables and forms: the Organizations, Contacts, Deals and Products tables, their cards on a phone and a tablet, their search, sort and filters, the forms, duplicates and the error messages | TBL-1 to TBL-7, detail 18, Decisions 4, 11 and 39 |
| [organizations.md](specs/organizations.md) | What an organization has, its table and page, and the industries | ORG-1 to ORG-3, detail 19 |
| [contacts.md](specs/contacts.md) | What a contact has, their name and status, status changes, their table and page | CON-1 to CON-3, BR-5, details 16 and 17 |
| [deals.md](specs/deals.md) | What a deal has, stages and probabilities, close dates, the main contact, every stage change, its table and page | DEAL-1 to DEAL-8, BR-1, BR-2, BR-4, details 1 to 5 and 25, Decisions 5 and 9 |
| [pipeline.md](specs/pipeline.md) | The board: its columns and cards, one stage at a time on a phone, moving cards by dragging, by keyboard and by their menu, and the totals | PIPE-1 to PIPE-8, PERF-3, details 7 and 8, Decisions 1, 16, 18 and 40 |
| [products.md](specs/products.md) | The price list: what a product has, prices in dollars and cents, archiving and restoring, its table and page | PROD-1 to PROD-5, detail 30, Decision 49 |
| [activities.md](specs/activities.md) | Activities and timelines: logging activities, follow-ups, timeline entries, stage and status changes, and what each timeline holds | ACT-1 to ACT-3, TL-1 to TL-4, BR-6, details 9 to 13 and 15, Decision 7 |
| [dashboard.md](specs/dashboard.md) | The four figures, the charts, the funnel, follow-ups and recent activity | DASH-1 to DASH-8, BR-7, details 14 and 21, Decisions 8, 10 and 20 |
| [search.md](specs/search.md) | The top bar's search, what each search matches, and ignoring capitals on both databases | SRCH-1, PERF-2, detail 20, Decision 35 |
| [deleting.md](specs/deleting.md) | What each delete does, and the delete dialog | DEL-1, DEL-2 |
| [data.md](specs/data.md) | Data, commands and sample data: the databases, their indexes and settings, migrations, row-level security, times, the sample data, and the commands, such as `npm run dev`, `npm run seed` and `npm run empty` | DATA-1 to DATA-5, RUN-1, details 22 to 24, Decisions 3, 14, 17, 33 and 34 |
| [accessibility.md](specs/accessibility.md) | WCAG 2.2 AA, keyboard, touch, focus, contrast, colour, dialogs, charts and motion, and how they're checked | A11Y-1 to A11Y-8, Decision 12 |
| [architecture.md](specs/architecture.md) | How it's built: where it runs, the architecture, the repository layout, the API, the business areas, the frontend's libraries, what loads on its own, and Render | Decisions 21, 36, 45 and 47 |
| [visual-design.md](specs/visual-design.md) | Colour in light and dark mode, type, shape and spacing, words and formats, styling, and what the mockups decide | Decision 27 |
| [harness.md](specs/harness.md) | Tests, checks, hooks, CI and the subagents, how the tests sign in, tests in several worktrees at once, and Safari on simulated devices | Decisions 13, 15, 23, 24, 25, 28, 37, 46 and 48 |

## IDs

- **Requirements:** each requirement has an ID, such as DEAL-4, so that the code, the tests and each change's plan can refer to it.
- **Rules in detail:** these settle the finer points of how Accountable behaves. The requirements include each one, and the code cites them by number, such as "detail 17".
- **Business rules:** BR-1 to BR-7, such as "BR-1, a stage change".
- **Decisions:** these settle finer points of the design. The code cites them by number, such as "Decision 16".
- Details and decisions are numbered across the whole spec, not per file. A new one takes the next number after the highest in the index, goes in the file of its area, and is added to the index.

## Later

Quotes and invoices come later, and will take their prices from the products and use the company's settings ([settings.md](specs/settings.md)). Nothing else planned is left unbuilt. Of what's not included, roles and seeing other people's changes without refreshing are the likeliest next steps, and nothing in this design gets in their way:

- everyone who signs in is in the `users` table, and every record says who added it and who last changed it (Decision 32)
- all the data goes through `/api`, which always knows who's asking (AUTH-1)
