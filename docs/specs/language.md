# Languages

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

Accountable is in English, Dutch and Spanish. Each person chooses their own, and everyone works on the same data.

The spec quotes the English text. The Dutch and the Spanish are in the catalogues (Decision 42), and "The main terms" below fixes the words that matter most.

## Rules in detail

- **Detail 28. Which language System gives.** The browser lists the languages its user prefers, in order. System takes the first one that Accountable has, whatever its region: `nl-BE` gives Dutch and `es-MX` gives Spanish. A browser that prefers German, then Dutch, gets Dutch. If none matches, it's English. Where someone is plays no part.
- **Detail 29. Reading a typed amount.** A form reads an amount the way its language writes it, with or without the `$` sign, before or after the number: "$48,500" in English, "$ 48.500" in Dutch, "48.500 $" in Spanish, and "48500" in all three. A separator counts only where it splits off groups of three digits. Anything else is refused with the field's message and never guessed at, so "48.500" in English, "48,500" in Dutch and, for a deal's value, "48500.00" in any language are errors.
  - A deal's value is in whole dollars, as in these examples. A product's unit price can also have cents: the language's decimal sign and exactly two digits, so "$49.50" in English, "$ 49,50" in Dutch and "49,50 $" in Spanish. "49.5" is an error in every language, and "49,50" is one in English.
  - A tax rate, which has decimals, has a rule of its own (detail 32).

## Requirements

- **LANG-1** Everything Accountable says is in the chosen language, across every section: pages, forms, charts, dialogs, menus, tooltips, messages, errors that come from the server, the sign-in screen, the browser tab's title, and what only a screen reader hears. The stages, contact statuses, activity types and industries are translated too.
- **LANG-2** The language is System, English, Nederlands or Español. System, the default, follows the browser (detail 28), and changes with it while the page is open.
  - It's chosen in the user menu, on every page (NAV-4), or on the sign-in screen.
  - The choice is remembered in the browser, not the database, so each browser keeps its own and `npm run seed` doesn't change it. It's applied before anything is drawn, so a Dutch page never shows English first (Decision 41).
  - Choosing one changes the whole page at once, without reloading it. The page, a table's search, sort and filter, an open form and what's typed in it stay as they were. A message already showing in the corner keeps the language it came in.
- **LANG-3** Dates, times, numbers, percentages and money follow the language, as "Words and formats" in [visual-design.md](visual-design.md) shows. Amounts are in US dollars in every language (GEN-5). English has US formats, in a British browser too. Lists and tables sort by the language's own alphabet.
- **LANG-4** These are the same in every language:
  - what people typed, such as names, notes and descriptions, the company's details, its tax label included, and the sample data, which is in English, as is the name of its author, "Sample data"
  - the name "Accountable"
  - each page's address, so a link works for everyone
  - what's stored in the database, and what the server writes to its log or the terminal
- **LANG-5** Adding a language takes its catalogue and its entry in the list of languages, and no change to a page, the backend or the database.

## The main terms

Each term is the same wherever it appears.

| English | Nederlands | Español |
|---|---|---|
| Dashboard | Dashboard | Panel |
| Pipeline | Pipeline | Pipeline |
| Deal, deals | Deal, deals | Negocio, negocios |
| Contact, contacts | Contact, contacten | Contacto, contactos |
| Organization, organizations | Organisatie, organisaties | Organización, organizaciones |
| Product, products | Product, producten | Producto, productos |
| Activity, activities | Activiteit, activiteiten | Actividad, actividades |
| Follow-up, follow-ups | Vervolgactie, vervolgacties | Seguimiento, seguimientos |
| Expected revenue | Verwachte omzet | Ingresos previstos |
| Unit price | Stukprijs | Precio unitario |
| Settings | Instellingen | Ajustes |
| Quote | Offerte | Presupuesto |
| Invoice | Factuur | Factura |
| Tax label | Naam van de belasting | Nombre del impuesto |
| Tax rate | Belastingtarief | Tipo impositivo |
| Payment terms | Betalingstermijn | Plazo de pago |
| Prefix | Voorvoegsel | Prefijo |
| **Stages:** New | Nieuw | Nuevo |
| Qualified | Gekwalificeerd | Cualificado |
| Proposal | Offerte | Propuesta |
| Negotiation | Onderhandeling | Negociación |
| Won | Gewonnen | Ganado |
| Lost | Verloren | Perdido |
| **Statuses:** Lead | Lead | Lead |
| Qualified | Gekwalificeerd | Cualificado |
| Customer | Klant | Cliente |
| **A product:** Active | Actief | Activo |
| Archived | Gearchiveerd | Archivado |
| Archive | Archiveren | Archivar |
| Restore | Terugzetten | Restaurar |
| **Activity types:** Note | Notitie | Nota |
| Call | Gesprek | Llamada |
| Email | E-mail | Correo |
| Meeting | Afspraak | Reunión |
| **Industries:** Software & IT | Software en IT | Software y TI |
| Financial services | Financiële dienstverlening | Servicios financieros |
| Healthcare | Gezondheidszorg | Sanidad |
| Manufacturing | Industrie | Industria |
| Retail & e-commerce | Retail en e-commerce | Comercio y e-commerce |
| Education | Onderwijs | Educación |
| Professional services | Zakelijke dienstverlening | Servicios profesionales |
| Logistics & transport | Logistiek en transport | Logística y transporte |
| Media & marketing | Media en marketing | Medios y marketing |
| Real estate & construction | Vastgoed en bouw | Inmobiliaria y construcción |
| Energy & utilities | Energie en nutsbedrijven | Energía y suministros |
| Hospitality & travel | Horeca en reizen | Hostelería y viajes |
| Non-profit | Non-profit | Sin ánimo de lucro |
| Public sector | Publieke sector | Sector público |
| Other | Overig | Otros |

"Negocios" and not "Oportunidades", because the shorter the six names are, the fewer phones have a tab bar that scrolls (NAV-1). In Dutch a quote and the Proposal stage are both "Offerte", the usual word for each.

## How it's written

- Dutch and Spanish have the English text's tone: plain, short and friendly ("Words and formats" in [visual-design.md](visual-design.md)). They address people as "je" and "tú". Spanish is Spain's, and everyone whose browser prefers any kind of Spanish gets it.
- A usual loanword stays, such as "Lead" and "Pipeline".
- Each message is a whole sentence in its catalogue, with places for names and numbers, and never put together from parts, because the order of words, their gender and their plurals differ. Where a word changes the sentence, each has its own, such as "Deze notitie verwijderen?" and "Dit gesprek verwijderen?".
- Dutch and Spanish write days and months without a capital. One that starts a line of its own has it, such as "Dinsdag 15 december" at the top of the dashboard.

## Decisions

- **Decision 41. Where the language is kept.** The choice belongs to the browser, like the theme (Decision 26), so it's kept in `localStorage` under `accountable-language`, as `system`, `en`, `nl` or `es`. A missing or unknown value is System.
  - `lib/language.ts` works like `lib/theme.ts`. `main.tsx` calls it before the first draw, and it sets `<html lang>`. `index.html` needs no script for this, because it holds no text to translate.
  - While System is chosen, it listens for the browser's `languagechange` event.
  - If the browser blocks site data, the page follows the browser's languages, and the menu still changes the language until a reload and says so, as for the theme.
- **Decision 42. The catalogues.** i18next finds each text by its key, fills in names and numbers, and picks the plural by the language's own rules. There's one catalogue per language in `frontend/src/locales/`, `en.ts`, `nl.ts` and `es.ts`, built into the app, so changing language needs no request and works offline.
  - English is the source. The other catalogues have its type, so a missing or misspelled key fails the type check.
  - Components find their texts with `useText` in `lib/language.ts`, which draws them again when the language changes. It's the app's own and not react-i18next's hook, because it's lighter, and a board has hundreds of cards (PERF-1). Every component that shows text, or a date, a number or an amount, calls it, because one that skips drawing would keep the old language. What React doesn't draw, such as a message in the corner, uses `t` from the same file.
  - react-i18next's `Trans` is for a sentence with an element in it, such as a link or a date. A name that someone typed goes in as an element and never as a value, because `Trans` would read a `<` in it as markup.
  - No text is written in the frontend's code outside the catalogues. `npm run check:eslint` refuses it (Decision 23), so new text can't be left in English only.
  - The names of the stages, statuses, activity types and industries are looked up by what's stored. An industry is stored as its English name, which is its key.
- **Decision 43. The server's messages.** The server doesn't know the reader's language. Each error it sends has its English words, as before, and a code with any values, such as `too_long` with a limit of 120. The page finds the text by the code. For a code it doesn't know, as when a page left open is older than the server, it shows the English words.
- **Decision 44. Formats.** The browser's own `Intl` formats every date, time, number and amount on the page, and sorts text. date-fns still works out dates, but doesn't write them, because its Dutch short months have a dot ("15 dec."). Some browsers put a narrow space before "PM", which is made an ordinary one, so the English text is the same everywhere. Dutch and Spanish put a no-break space between a number and its `$` or `%`. In JetBrains Mono that space is as wide as a digit, so it's taken from Instrument Sans instead, where it's about a third of that. A formatter is made once for each language and keeps the time zone it was made in, so it's given the date's local day and time as if they were UTC, and stays right when the computer changes time zone.

## Date fields

The browser draws the date fields in forms, and Accountable can't choose their language. Chrome, for example, takes the order of day and month from the computer's settings, whatever language the page is in. So someone who picks a language other than their computer's can see "03/12/2026" in a field and "3 dec 2026" on the page. What's saved is right either way.

## Screens

- **In the user menu** (NAV-4), "Language" is a group under "Theme", with System, English, Nederlands and Español, and a tick beside the current one. Choosing one closes the menu.
- **On the sign-in screen,** a small "Language" dropdown with the same four choices sits under the panel, in the middle. It's also there when Accountable isn't answering.
- Each language's name is written in that language, whatever the page is in, so people can find their own. "System" is translated. There are no flags, because a flag stands for a country. A languages icon beside the group's name and the dropdown helps someone who can't read the page.
- **Longer words.** Dutch and Spanish often take more room than English. Text wraps as in [screen-sizes.md](screen-sizes.md), and a single word too long for its place goes onto a second line at a hyphen, as "Onderhandeling" does on a stage button when a phone is under about 375 px wide, and "Hoofdcontact" at the top of the Deals table. The browser's own dictionary finds the place, in the language of the page. A table's column can have its own width in a language that needs it (`widthIn`), as in the Deals table, where "Toegevoegd door" needs more room than "Added by". A language added later has the usual widths until someone gives it its own (LANG-5). On the board, the button at the top of a stage is shorter than "Add deal": "Deal" in Dutch and "Añadir" in Spanish, after its plus sign. A screen reader hears all of it, such as "Deal toevoegen aan Onderhandeling".

## Accessibility design

- `<html lang>` is always the language shown, so a screen reader pronounces it properly (WCAG 3.1.1). Each language's name in the menu and the dropdown is marked with its own (3.1.2).
- What people typed isn't marked, because Accountable doesn't know its language. A screen reader reads an English note on a Dutch page as if it were Dutch.
- The languages in the menu are `menuitemradio`s, like the themes. On the sign-in screen it's a native dropdown with a label.
- After a choice, the focus goes back to the menu's button, or stays on the dropdown.
