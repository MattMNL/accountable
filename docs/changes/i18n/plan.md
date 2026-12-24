# Plan: i18n

Carries out `intent.md` as `docs/spec.md` and `docs/specs/language.md` describe it. The database, the sample data and the addresses don't change.

## Files that change

**New, in `frontend/src/`**
- `lib/language.ts`: the list of languages, the choice, System, `<html lang>` (Decision 41)
- `locales/en.ts`, `nl.ts`, `es.ts`: every text, with English as the source (Decision 42)
- `components/LanguagePicker.tsx`: the sign-in screen's dropdown

**Changed, in `frontend/`**
- `package.json`, `vite.config.ts`: i18next and react-i18next
- `src/main.tsx`: sets the language before the first draw
- `src/lib/`: `format.ts` and `dates.ts` (Decision 44), `forms.ts` (detail 29), `meta.ts`, `deletes.ts`, `table.ts`, `serverErrors.ts`, `usePageTitle.ts`
- `src/api/client.ts`, `types.ts`: error codes (Decision 43)
- `src/components/` and the eight folders in `src/features/` that hold text: about 500 texts in 67 files today
- CSS: the stage buttons (`StageControl`, `Pipeline`), the tablet's rail and the user menu (`AppShell`), the sign-in screen

**Changed, in `backend/accountable/`**
- `errors.py`, `schemas.py`, `main.py`, and the modules that raise errors: `organizations.py`, `contacts.py`, `deals.py`, `activities.py`

**Tests, checks and documents**
- `e2e/language.spec.ts` (new), `layout.spec.ts`, `accessibility.spec.ts`, `playwright.config.ts`, `support/fixtures.ts`
- `eslint.config.js`: the rule against text in the code (Decision 23)
- `AGENTS.md`, `docs/STANDARDS.md`, `docs/STATUS.md`, `.claude/agents/ui-check.md`, and the spec wherever the build differs from it

## Order of work

Each phase adds its texts in all three languages at once, and ends with `npm run check:quick` passing.

1. **Foundation.** Add the libraries, `lib/language.ts` and the typed catalogues, and set the language before the first draw. Add the lint rule, with a list of folders not done yet that shrinks to nothing.
2. **The picker.** The "Language" group in the user menu, and the dropdown on the sign-in screen with that screen's texts. From here each phase can be seen in every language.
3. **Formats.** Money, numbers, percentages, dates, sorting, and reading typed amounts.
4. **Errors.** The server sends a code with its English words. Forms keep the code, so an error under a field changes with the language.
5. **Shared words.** Stages, statuses, types and industries, then the shared components, the delete questions, and the tables' headings, counts and filters. Needs your yes on the main terms first.
6. **Records.** Organizations, contacts, deals, activities and the search.
7. **Pipeline and dashboard.** The board, the menu's moves, what a screen reader hears, the charts and their summaries.
8. **Longer words.** Every page in Dutch and Spanish at each size: the hyphen on stage buttons, the wider rail, table headings, chart axes, the menu on a turned phone.
9. **Proof.** The end-to-end tests, the screenshots, ui-check, the checks by hand, the documents, then a full `npm run check`. The review comes after that.

## Risks

- **Text fixed when the app loads.** Table columns, form messages and menu lists are constants today, so they'd keep the first language. They become keys, looked up when drawn.
- **Parts that don't redraw.** Cards and table rows skip redrawing when their data is the same. They must listen for the language. Redrawing the whole app instead would clear a half-filled form (LANG-2).
- **Speed.** Moving a card is already close to its 100 ms limit on this Mac. Formatters and date labels are kept per language, and the speed tests run before and after phases 3 and 7.
- **English changing by accident.** Existing tests keep their English words. One that needs new words is a fault, apart from typed amounts, which get stricter (detail 29).
- **Names shown wrongly.** i18next escapes `&` by default, so `Harbor & Finch` would show as `Harbor &amp; Finch`. That's turned off, because React already escapes.
- **Hyphens.** Browsers split words from their own dictionaries, and one may lack Dutch. If so, the break point goes in the stage button by hand.
- **Wrong or clumsy wording.** You check the Dutch. Nobody checks the Spanish, and STATUS.md says so.
- **Date fields** follow the computer's settings, not the page's language. Accepted, and in the spec.
- **A surprise at the merge.** Anyone whose browser prefers Dutch or Spanish sees it on their next visit. Tell the team first.

## Proof

**Unit tests, Vitest**
- System takes the first language it has: `nl-BE`, `es-MX`, German then Dutch, and none that match
- the choice is saved, an unknown one is System, `languagechange` is followed, and blocked site data still allows a change
- the three catalogues have the same places for names and numbers, and every plural their language needs
- every code in `errors.py` has a text in each catalogue
- money, percentages, dates and times in each language, with today's exact English
- typed amounts: "48.500" is 48,500 in Dutch and an error in English, and "48500.00" is an error in all three
- tables sort and search by the translated stage, status and industry
- a card, a table and an error under a field change language without losing what's typed
- the user menu and the sign-in dropdown tick and name the languages rightly

**Unit tests, pytest**
- each error has its code, its values and the same English words as before: every form field, duplicates, a contact from another organization, 401, 404 and 503

**End-to-end tests, Playwright**
- choosing Nederlands in the user menu changes the page, and it's still Dutch after a reload and after `npm run seed` (success criterion 2)
- a Dutch, a Mexican and a German browser start in Dutch, Spanish and English, with System ticked
- choosing Español on the sign-in screen keeps the typed email, and the app opens in Spanish
- a table's search and filter, and a half-written activity, survive a change of language
- no page in Dutch or Spanish still shows a text from the English catalogue
- in Dutch: a duplicate email's error, a deal saved with "48.500", and a card moved by keyboard with its announcements
- every page in Dutch and Spanish on a phone, a tablet and a computer: nothing cut off or scrolling sideways, and axe passes
- all the existing tests, in US English

**Screenshots, in `docs/changes/i18n/`**
- `dashboard-nl.png`, `dashboard-es.png`, `pipeline-nl.png` and `pipeline-es.png`, on a computer in light mode

**By hand, before the review**
- You: read the main pages in Dutch, and use the app in Dutch on the iPhone and iPad, with VoiceOver on the iPhone
- Me: Chrome, Edge and Firefox in all three languages, 400% zoom and wider text spacing in Dutch, and ui-check in English
- You: Safari on the computer in Dutch and Spanish
