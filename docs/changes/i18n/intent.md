# Intent: i18n

## Problem

Accountable is only available in English with hardcoded strings, and some people speak and/or understand other languages.

## Proposed outcome

A language picker on every page, across every section.

- It's a "Language" group in the menu under your initials, below "Theme", with a small picker on the sign-in screen too, which has no such menu.
- It offers System, English, Nederlands and Español. System is the default.

## Constraints

- Default language is detected by system language: System uses the first of the browser's preferred languages that Accountable has, or English if none matches. Location isn't used.
- The choice is remembered in the browser, like the theme, not in the database.
- Current English text stays as it is.
- Allows for other languages to be easily added later.
- A lint rule refuses text written in the frontend's code instead of the translations, so the app stays fully translated after this change.
- Adds Dutch(nl) and Spanish(es).
- Dates, times, numbers and money follow the language, such as "15 dec 2026", "15:30" and "$ 48.500" in Dutch. Amounts stay in US dollars. The value field on a deal also accepts amounts typed the language's way.
- The stages, contact statuses, activity types and industries are translated too, such as "Proposal" as "Offerte" and "Propuesta". A usual loanword, such as "Lead" in Dutch, stays. What's stored in the database doesn't change.
- Both languages are informal: "je" in Dutch and "tú" in Spanish.
- Spanish is Spain's, in its words and its formats, such as "48.500 $". Anyone whose browser is set to any kind of Spanish gets it.

## Not in this change

- Any other language, asian, Russian or otherwise.
- Detecting the language from someone's location or IP address.
- Keeping the language with a person's account, so that it follows them to another device.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in different languages are saved in docs/changes/i18n/.
4. Matthijs has read through the main pages in Dutch before the review. No Spanish speaker checks the Spanish, and docs/STATUS.md says so.
