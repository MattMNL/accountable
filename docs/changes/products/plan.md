# Plan: products

It builds what [intent.md](intent.md) asks for, as `docs/specs/products.md` describes it. No new dependencies.

## Files that change

**Backend, new**

- `products/`: `tables.py`, `errors.py`, `schemas.py`, `products.py` (reading, writing and search), `routes.py` and `seed.py` (the sample products, and more of them for the large data set)
- `migrations/versions/0003_products.py`: the empty table, its unique index on `lower(name)`, and row-level security on Postgres
- `seed/data.py`: fills and empties every area's tables, for the app's start, `npm run seed` and `npm run empty`
- `seed/command.py`: what the two commands share, which is naming the database file and asking first
- `seed/empty.py`: `npm run empty`

**Backend, changed**

- `main.py`, `migrations/env.py`, `seed/__main__.py`
- `crm/search.py` and `crm/schemas.py`: a `products` group in the search's reply

**Frontend, new**

- `products/`: `ProductsPage.tsx`, `ProductPage.tsx`, `ProductForm.tsx`, `schema.ts`, `api.ts`, `types.ts` and `useArchive.ts`

**Frontend, changed**

- `App.tsx`, and `components/AppShell/` for the sixth link and the tab bar
- `lib/paths.ts` (the new kind of record), `lib/format.ts` and `lib/forms.ts` (writing and reading a price)
- `components/`: `Money.tsx`, `Pill.tsx`, `DuplicateMessage.tsx`, and `DataTable/` for Archive and Restore on rows and cards
- `crm/search/GlobalSearch.tsx`, and in `crm/`, `api/types.ts`, `activities/api.ts` and `activities/Timeline.tsx`, whose records are never products
- `locales/en.ts`, `nl.ts` and `es.ts`

**Tests**

- New: `backend/tests/test_products.py` and `test_empty.py`, a test beside each new frontend file with logic, and `e2e/products.spec.ts`
- Changed: those listed under Proof, and the helpers in `e2e/support/` and `frontend/src/test/`

**Commands and documents**

- `package.json`: the `empty` script
- `AGENTS.md`, `docs/TECH_STACK.md` and `docs/STATUS.md`: `npm run empty` and the new section
- `.claude/agents/ui-check.md` and `ios-check.md`: Products in the pages they visit
- `docs/specs/architecture.md`: Decision 47 names `seed/data.py` in place of `seed/__main__.py`. Any other area file, if the build shows the spec to be wrong

## Order of work

Each step ends with its own tests written and `npm run check:quick` passing.

1. **Products in the backend.** The table and its migration, then the API: list, read, add and edit, with `is_active` to archive and restore, and no delete. It accepts only a JSON integer for the price.
2. **Sample data and commands.** About a dozen products, one or two archived, named and priced to fit the sample deals. Then `seed/data.py`, `npm run seed` using it, and `npm run empty`.
3. **Search in the backend.** Active products only, up to 5. A result carries its price in cents, because the server doesn't know the reader's language.
4. **Shared frontend parts.** Reading and writing prices, the texts in three languages, the Archived pill, the message for a name in use, and Archive and Restore in the table and the cards.
5. **The Products pages.** The list with its Active and Archived filter, the form, the product's page, the sixth link, and the search's Products group. On a phone, the tab bar brings the open page's tab into view.
6. **End-to-end tests.** Products in every test that goes through all the pages, forms or kinds of record, then the new tests.
7. **Finish the build.** See each new or changed test fail once, by breaking what it checks. Look at the unit tests' times. Compare the spec with what was built, update `docs/STATUS.md`, and run `npm run check`.

## Risks

1. **A second press archives the next product.** Table rows are reused by position, so after a refresh the button that had the focus belongs to the next product. The table moves the focus to that product's name, unless the person has already moved it elsewhere.
2. **The spec doesn't say where the focus goes after archiving the last row when others remain.** I'd move it to the row before, and add that to the spec.
3. **The migration can't be undone by going back to older code.** I tried it on a throwaway database: code without `0003` stops at the start with "Can't locate revision identified by '0003'".
   - Don't run `npm run dev` on this branch before the merge, because it would upgrade the team's database while `main` can't read it.
   - After the merge, undoing the deploy means a new change that keeps the migration.
   - To go back to `main` in this folder after `npm run dev:local`, delete `data/accountable.db` first.
4. **A price that's wrong by a factor of 100.** The check that other whole numbers use also takes `"4950"` and `4950.0`, so products get a stricter one. The form works from the typed digits, with no decimals on the way.
5. **An iPhone's number keypad may lack the right decimal sign.** I believe it follows the phone's region, not Accountable's language, so a Dutch page could make "49,50" impossible to type. I haven't tested this. The price field uses the ordinary keyboard, and ios-check looks at it later.
6. **The message for an archived name links the wrong word.** Today the link goes on the last place the name appears. This message continues after the name, so a product called "name" would break it. The link will go by the name's place in the text.
7. **Little room left in what every page loads (PERF-4).** A build of the branch as it is now has 322 kB of JavaScript out of 350, and 13.3 kB of CSS out of 15. Products reuse the existing styles, and `build.test.ts` checks both limits.
8. **A new kind of record asks for texts that make no sense,** such as deleting a product or logging an activity on one. The CRM already has a type for its own three kinds, `CrmKind`. Its records and timelines will use that one, so those texts aren't needed.
9. **Two people saving the same name at the same moment.** The database's index refuses the second, but the page shows a general error and not the message about the name. Organizations work this way today, and I'd leave both as they are.
10. **Sample data that shifts.** The sample deals come from a fixed random seed. Products don't draw from it, so the existing data and its tests stay the same.

## Proof

Numbers in brackets are the intent's success criteria.

**Unit tests, backend (pytest)**

- `test_products.py`
  - add, read, edit and list, with archived products in the list, and who added and last changed each (2)
  - prices of 0 and 100,000,000 cents accepted; -1, 100,000,001, `49.5`, `4950.0`, `"4950"`, `true` and a missing price refused (3)
  - a name in use refused on adding and on editing, whatever its capitals, those with accents included ("Café plan" and "CAFÉ PLAN"), and with its own message when an archived product has it; saving a product under its own name works (4)
  - a missing name, a name over 120 characters and a description over 500 refused
  - archive and restore, each setting who last changed it; `DELETE` refused; an unknown product gives a 404 (2)
- `test_search.py`: products found by part of a name in any case, at most 5, with the price in cents, and never an archived one (2)
- `test_seed.py`: about a dozen products, one or two archived, by "Sample data"; 1,000 in the large set; the CRM's sample data unchanged (5)
- `test_empty.py`: no record left of any kind, people kept, "no" changes nothing, `--yes` skips the question, an unknown word refused, the SQLite file only, and still empty after a restart, also when there was no file before (5)
- `test_migrations.py`: an old database gets an empty products table and keeps its rows; the index refuses a duplicate; row-level security on Postgres
- `test_startup.py`: a new database starts with products, and one with data gets none
- `test_layout.py`: the files that may import an area, with `seed/data.py`
- `test_errors.py`: the new errors' words and codes
- `test_auth.py`: it already goes through every route, so it covers the new ones

**Unit tests, frontend (Vitest)**

- `lib/forms.test.ts`: typed prices in each language, with and without `$` and separators; "49.5" refused everywhere and "49,50" refused in English (3)
- `lib/format.test.ts` and `Money.test.tsx`: `$49.50`, `$ 49,50` and `49,50 $`, and always two decimals (3)
- `DuplicateMessage.test.tsx`: the link on the right words, for a product called "name" too (4)
- `DataTable.test.tsx` and `RecordCards.test.tsx`: Archive or Restore in place of Delete; the focus on the next name, on the one before after the last row, on "Add product" when none is left, and left alone when it's elsewhere
- `products/schema.test.ts` and `ProductForm.test.tsx`: each message, the price filled in for editing, and the server's errors under their fields (2, 4)
- `ProductsPage.test.tsx`: Active first, the counts, Archived on choosing it, and the messages after Archive and Restore (2)
- `ProductPage.test.tsx`: the price, the Archived pill, no timeline, and one button taking the other's place with the focus kept (2)
- `GlobalSearch.test.tsx`: the Products group, with prices in the page's language (2, 3)
- `AppShell.test.tsx` and `App.test.tsx`: six links, the two new addresses, and the open page's tab scrolled into view
- `catalogues.test.ts`, `layout.test.ts` and `build.test.ts`: they already cover new texts, new areas and the size limits

**End-to-end tests (Playwright)**

- `products.spec.ts`
  - a product added, edited, found with the top bar's search, archived, gone from the table and the search, and restored (2)
  - every column sorted both ways, the table's search, and the filter kept after a refresh
  - a name in use, in other capitals, by an active and by an archived product, with the link to it (4)
  - archiving two products in a row with the keyboard alone archives those two and no other
- `reset.spec.ts`: `npm run empty` on "no" and on "yes", with every list empty afterwards, and `npm run seed` bringing the products back (5)
- `phone.spec.ts`: a product added, archived and restored by tapping only; all six tabs in view at 390 px in each language; at 320 px, the open page's tab fully in view
- `perf.spec.ts`: the Products page within 1 second, and its search, sort and filter within 100 ms, with 1,000 products, on a computer, a phone and a tablet
- `language.spec.ts`: prices in Dutch and Spanish, and a price typed the Dutch way saved right (3)
- Products added to the pages, forms and results that these already go through: `navigation`, `search`, `accessibility`, `layout`, `large-text`, `language`, `tablet`, `theme`, `auth` and `who`

**The whole build**

- Every new or changed test seen failing once
- Every unit test under a second on this computer, from the times in the run's own output
- `npm run check` passes (1)
