# Company settings

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

The business's own details, for its documents: its name and address, its sales tax, how long customers have to pay, and how quotes and invoices are numbered. There's one set for the whole team. Nothing uses them yet, because quotes and invoices come later.

The theme and the language aren't settings of the company. Each person chooses their own in the user menu ([theme.md](theme.md)).

## Rules in detail

- **Detail 31. Blank isn't 0.** A blank tax rate or blank payment terms means not set, and is saved as nothing. A rate of 0% is a tax of nothing, and terms of 0 days mean due at once. Both are kept as 0.
- **Detail 32. Reading a typed tax rate.** The field reads a rate with the decimal sign of the page's language: "8.875" in English, "8,875" in Dutch and Spanish, with or without a `%` after it. The other sign is refused and never guessed at, so "8,875" in English and "8.875" in Dutch are errors.
  - The field shows the saved rate the same way, without a `%` and without zeros at the end.
  - When the language changes while the page is open, a rate you haven't changed is written the new way. One you've typed stays as you typed it (LANG-2), and if it isn't a rate in the new language, saving says how to write it.

## Requirements

- **SET-1** The Settings page, at `/settings`, holds the company's details. It's opened from the menu under your initials (NAV-4). There's one set of settings, in the database: everyone who signs in sees the same ones, and anyone can change them (GEN-4). They can't be deleted.
- **SET-2** The settings are:
  - the company name: required, at most 120 characters
  - the address: one box of several lines, typed as it should appear on a document. Its line breaks are kept. At most 500 characters
  - the email: an email address
  - the phone number: at most 60 characters
  - the tax label: free text, such as "Sales tax" or "VAT", at most 60 characters
  - the tax rate: a percentage from 0 to 100, with up to three decimal places, such as 8.875% (detail 32)
  - the payment terms: a whole number of days from 0 to 365
  - the quote prefix and the invoice prefix, such as "QT-" and "INV-": at most 10 characters each, and only the letters A to Z, large or small, digits and hyphens

  Everything but the company name can be blank (detail 31).
- **SET-3** The page checks every value before saving, and the server checks them again, with the same messages (TBL-6, Decision 4). If one value is refused, nothing is saved.
- **SET-4** The page shows who last changed the settings, and when. A save that changes nothing changes no one (detail 27).
- **SET-5** The settings are never missing. A new database starts with those of a made-up company that fits the sample deals ("Sample data design" in [data.md](data.md)), last changed by "Sample data". A database made before there were settings gets the same ones when the app brings it up to date. The team then replaces them with its own on the page. `npm run seed` puts the made-up company's back, and `npm run empty` leaves them as they are (DATA-3, DATA-5).

## Data model

**company_settings**: one row

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key, always 1 (a check constraint) |
| name | text | required, ≤ 120 |
| address | text | optional, ≤ 500, with its line breaks |
| email | text | optional, ≤ 254 |
| phone | text | optional, ≤ 60 |
| tax_label | text | optional, ≤ 60 |
| tax_rate_thousandths | integer | optional, 0 to 100,000: the rate in thousandths of a percent (Decision 51) |
| payment_terms_days | integer | optional, 0 to 365 |
| quote_prefix, invoice_prefix | text | optional, ≤ 10 |
| updated_at | datetime | set by the server |
| updated_by | text | required, a link to `users` (Decision 32) |

There's no `created_at` or `created_by`, because nobody adds the settings.

## Decisions

- **Decision 50. One row, which a migration adds.** Migration `0004` makes the table and puts the made-up company's row in it, so a new database and one that already has data get their settings the same way, and no code has to handle settings that aren't there. The check on `id` keeps a second row out.
- **Decision 51. The tax rate is a whole number of thousandths of a percent.** 8.875% is stored as 8875. SQLite has no exact type for decimals, and a rate that's a hair off could make an invoice's tax a cent wrong. The API takes and gives the percentage itself, as a number such as 8.875, or `null` when it isn't set. It refuses a fourth decimal place and never rounds one away.
- **Decision 52. A save sends only what you changed,** as the deal form's does. If two people have the page open and change different settings, neither undoes the other's change. If both change the same one, the last save stands.

## Screens

- **The Settings page.** The title "Settings", with a line in muted ink under it, such as "Last changed by Dana Ortiz, Dec 3, 2:15 PM". The time opens the full date ("Full dates" in [accessibility.md](accessibility.md)). Below is one form, ready to change, in three panels under one another, at most 720 px wide and lined up with the title:

  | Panel | Field | Hint under the field |
  |---|---|---|
  | Company | Company name, marked "Required" | |
  | | Address, four lines tall | "As it should appear on a document." |
  | | Email and Phone, side by side | |
  | Tax and payment | Tax label | "What the tax is called, such as Sales tax or VAT." |
  | | Tax rate (%) | "0 means no tax. Leave it empty if it isn't set." |
  | | Payment terms (days) | "0 means due at once. Leave it empty if it isn't set." |
  | Document numbers | Quote prefix | "What a quote's number starts with, such as QT-." |
  | | Invoice prefix | "What an invoice's number starts with, such as INV-." |

  - The browser doesn't offer the reader's own contact details for the company's, such as Safari's "AutoFill Contact".
  - Tax label and Tax rate are side by side, and so are the two prefixes. On a phone every field is in one column.
  - The primary button, "Save", is under the last panel. A problem that isn't about one field, such as the server not answering, is shown just above it, and the page scrolls if it has to, so that the button stays in view.
  - While a save is on its way, "Save" isn't disabled, so it keeps the focus, but a second press does nothing. What you type meanwhile stays, and counts as unsaved.
  - After a save the page stays open, "Settings saved" shows in the corner, and the line under the title changes.
  - When the page comes back into view, such as when you switch back to its tab, it asks for the settings again if they were loaded half a minute ago or more. Clicking back into a window that stayed in view doesn't ask. Someone else's change shows in the fields you haven't changed. What you've typed stays, and so does an error that's showing.
  - Going to another page without saving loses what was typed, without a warning, as closing any other form does.
- **Loading and errors** are as on the other pages ("States" in [general.md](general.md)): grey shapes while the settings load, and "Couldn't load the settings." with the reason if they can't be.

## Accessibility design

- Each panel is a section named by its title. A field's hint and its error both describe the field, so a screen reader reads them with it. The units are in the labels, "Tax rate (%)" and "Payment terms (days)", so they're heard too.
- A save that's refused moves the focus to the first field with an error. After one that works the focus stays on "Save", and a screen reader hears "Settings saved".
