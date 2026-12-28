# Visual design

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

The brand guidelines come first. The look follows Mockup C, Spotlight (see "What the mockups decide").

The page layout is in [general.md](general.md), and each screen is in its area's file, such as [dashboard.md](dashboard.md).

## Colour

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
| `--danger-text` | `--raspberry-strong` `#C63B5C` | Red text and outlines: form errors and the Delete buttons' text. On hover a Delete button takes the Raspberry tint, with `--ink` text like every tint, because red on it is only 3.99:1 |
| `--ink-on-dark-muted` | `#9FB4BA` | Labels and secondary text on Midnight (5.58:1) |
| `--primary` | Sea Green `#06D6A0` | Primary buttons and the active nav item, with Midnight text (6.40:1); the New stage |
| `--primary-text` | `#047E5E` | Sea Green as text or a thin line on light backgrounds (5.06:1) |
| `--marigold` / `--marigold-text` | `#FFC145` / `#8C6A26` | The Qualified stage and the Qualified status |
| `--coral` / `--coral-text` | `#F78C6B` / `#A35C47` | The Negotiation stage |
| `--cerulean` / `--cerulean-strong` | `#118AB2` / `#0F789B` | Information, the Proposal stage, links and the focus ring (`--cerulean-strong`) |
| `--raspberry` / `--raspberry-strong` | `#EF476F` / `#C63B5C` | Alerts only: the Late and Overdue badges, Delete buttons and errors. White text goes on `--raspberry-strong` (5.02:1). |
| Tints | Sea Green `#D2F8EE`, Marigold `#FFF4DE`, Coral `#FEEAE4`, Cerulean `#D4EAF1`, Raspberry `#FCDEE5` | Badge and highlight backgrounds and the open stages' pipeline columns, always with Midnight text (at least 9.6:1) |
| `--column-closed` | `#E3EAEC` | The Won and Lost pipeline columns and the Archived pill, with Midnight text (9.92:1) |
| `--neutral-mark` | `#6B8590` | The Lost stage, field outlines and inactive icons (3.90:1 on white) |
| `--divider` | `#E1E8EA` | Lines between table rows and list items, inside panels only |

- **Darker shades for small text.** White text on the brand's Cerulean has a contrast of 3.96:1, and on Raspberry 3.62:1, where normal-size text needs 4.5:1. So where Cerulean or Raspberry sits behind small text, as on a Delete button or a Late badge, the darker `--cerulean-strong` or `--raspberry-strong` is used, both 5.02:1 with white. The brand's own shades stay for icons, chart marks and large text. Sea Green, Marigold and Coral have darker shades for text for the same reason.
- **Stages:** each stage shows a small marker next to its name. New, Qualified, Proposal and Negotiation have a dot in Sea Green, Marigold, Cerulean and Coral. Won has a Midnight tick and Lost a grey cross. Charts use the same colours, with 2 px white gaps between segments.
  - There are six stages and five brand colours. Raspberry means "alert", so it isn't a stage colour.
  - Cerulean comes third so that Marigold and Coral, which are too alike to tell apart side by side (ΔE 14.5, where at least 15 is needed), are never next to each other. This order passes the colour-blindness check.
  - Won and Lost aren't open stages, so they have a tick and a cross instead of a colour.
  - Marigold is too light for thin lines on white, so every coloured mark on the dashboard also has a text label, and every chart can be shown as a table.
- **Contact statuses:** these are pills with Midnight text: Lead on the Cerulean tint, Qualified on the Marigold tint and Customer on the Sea Green tint.
- **Archived:** a pill on `--column-closed` with `--ink` text. It's grey because an archived product needs no attention. An active one has no pill.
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
| `--column-closed` | `#163843` | The Won and Lost pipeline columns and the Archived pill (8.59:1) |
| `--neutral-mark` | `#748E98` | The Lost stage, field outlines and inactive icons (4.72:1 on the page) |
| `--divider` | `#1B3A44` | Lines between table rows and list items |

- **The same in both modes:** the brand's five colours and their strong shades as fills, white on the strong fills, Midnight on Sea Green, and the hero. The hero stays Midnight with Sea Mist text, and on the darker page it reads as a raised panel. So the revenue chart looks the same in both modes.
- **Marks:** Won's tick is in `--ink`, so Midnight in light mode and Sea Mist in dark. A ticked checkbox is `--primary-text` with a white tick in light mode, and Sea Green with a Midnight tick in dark. In the open pipeline's legend, the Midnight key for expected revenue sits on a grey chip, so that it shows on black.
- **Depth:** shadows are based on black. The phone's tab bar is a black panel on the dark page. Floating menus and tooltips also get a faint Sea Mist ring, because a shadow doesn't show on black. The dialog backdrop is the page's colour at 75%, so a black dialog stands out from it as a panel does.
- **The browser's own controls:** `color-scheme: dark` makes the date pickers, dropdown lists and scrollbars dark, and the dropdown carets are Sea Mist.
- **Checked by a test:** `styles/tokens.test.ts` checks every text pair at 4.5:1 in both modes, and the field outlines, icons, chart marks and focus rings at 3:1 in dark mode. It also checks that every colour token has a dark value, unless it's on a short list of tokens that are the same in both modes.

## Type

All three fonts are bundled through the Fontsource packages, so they work without an internet connection. Instrument Sans and Instrument Serif have Latin letters only, which cover English, Dutch and Spanish and the accents of most other European languages, so a name in another script, such as Greek, shows in the computer's own font. JetBrains Mono shows numbers, so only its basic Latin letters are included (PERF-4).

| Style | Font | Size and line height | Weight |
|---|---|---|---|
| Page title | Instrument Sans | 28 / 34 | 600 |
| Panel title | Instrument Sans | 16 / 22 | 600 |
| Body and table text | Instrument Sans | 14 / 20 | 400 |
| Labels and metadata | Instrument Sans | 12 / 16 | 500 |
| Headline figures (the hero's four figures) | JetBrains Mono | 32 / 38 | 500 |
| Chart panel headline figures | JetBrains Mono | 24 / 30 | 500 |
| A card's value | JetBrains Mono | 18 / 24 | 500 |
| Money, counts, percentages and dates in tables and cards. A date in a sentence, such as "Follow up Dec 15", has the text's own font | JetBrains Mono, tabular | 13 / 20 | 400–500 |
| Accent: the dashboard's date line ("Tuesday, December 15"), the pipeline's line above its title and empty states | Instrument Serif | 20 / 26 | 400 |

The no-break space between a number and its sign, as in "$ 48.500", comes from Instrument Sans, because JetBrains Mono's is as wide as a digit ([language.md](language.md), Decision 44).

Numbers are right-aligned in tables, so the digits line up. On cards they're under their label, aligned left like the other fields.

The sizes are the same in every layout, with one exception: text in fields is 16 / 24 on a phone and a tablet ("Zoom" in [screen-sizes.md](screen-sizes.md)).

## Shape, spacing and depth

- **Spacing:** a 4 px grid. The three layouts share the grid and differ in the room they give:

  | | Phone | Tablet | Desktop |
  |---|---|---|---|
  | Content margin, right | 16 px | 24 px | 32 px |
  | Content margin, left | 16 px | 8 px, beside the rail | 8 px, beside the sidebar |
  | Gaps between panels | 16 px | 24 px | 24 px |
  | Panel padding | 20 px | 24 px | 28 px |
  | The dashboard's hero padding | 20 px | 28 px | 32 px |

  On a phone with its text at 200% (`docs/specs/screen-sizes.md`), the margins and both paddings are 12 px, a page's title is 22 px, and the dashboard's figures and its charts' totals are 20 px.

- **Corners:** 12 px on panels, 10 px on cards and 16 px on dialogs. Pills and buttons have 8 px corners, or full corners for pills.
- **Panels:** no outline. Panels stand out from the page by colour alone, with at most a very soft shadow. Dialogs have a clear shadow over a Midnight backdrop at 40% opacity. Dark mode's are described under "Colour".
- **Click and touch targets:** at least 24 × 24 px (WCAG 2.2). Table rows are 44 px tall. On a phone and a tablet, the navigation's links, the pipeline's stage buttons, menu items and a card's buttons are at least 44 px tall, which suits a thumb.
- **Links:** in a sentence and beside a record's name they're in `--link`. In the tables, on the cards and in the lists of linked records, a record's name is in `--ink`, semibold, and takes `--link` only under a mouse, because there every row is a link. On the pipeline's cards it stays in `--ink`.

## Words and formats

This is the English text. The Dutch and the Spanish follow the same rules, with the terms in [language.md](language.md).

- **Tone:** plain business English, short labels, no exclamation marks and no jargon.
  - The stages are New, Qualified, Proposal, Negotiation, Won and Lost. The statuses are Lead, Qualified and Customer, and the activity types Note, Call, Email and Meeting.
  - Buttons say what they do: "Add deal", "Log activity", "Mark done", "Delete contact", "Archive".
  - Error messages say what to do: "Enter a name.", "Enter an email like name@company.com.", "Another contact already uses this email: Dana Ortiz." Decision 4 lists them all.
- **Money:** `$48,500` for a deal and every total, and `$49.50` or `$1,200.00` for a product's price, always with its cents (GEN-5). Chart axes may shorten it to `$50K` or `$1.2M`. Tiles, tables and cards always show the full amount.
- **Dates:** the month is written as a word, so nothing is ambiguous: "Dec 15, 2026", or "Dec 15" in the current year. Times look like "3:30 PM". Recent activity uses "2 hours ago" for the last 24 hours and dates after that, with the full date in a tooltip.
- **Counts:** "1 deal", "3 deals". **Percentages:** "25%".
- **In each language** (LANG-3):

  | | English | Dutch | Spanish |
  |---|---|---|---|
  | Money | `$48,500`, `$4,850` | `$ 48.500`, `$ 4.850` | `48.500 $`, `4850 $` |
  | Prices | `$49.50`, `$1,200.00` | `$ 49,50`, `$ 1.200,00` | `49,50 $`, `1200,00 $` |
  | Chart axes | `$50K`, `$1.2M` | `$ 50K`, `$ 1,2 mln.` | `50 mil $`, `1,2 M $` |
  | Percentages | 25% | 25% | 25 % |
  | The tax rate, in its field | 8.875 | 8,875 | 8,875 |
  | Dates | Dec 15, 2026 | 15 dec 2026 | 15 dic 2026 |
  | Times | 3:30 PM | 15:30 | 15:30 |
  | Full dates | Tuesday, December 15, 2026 at 3:30 PM | dinsdag 15 december 2026 om 15:30 | martes, 15 de diciembre de 2026, 15:30 |

  Spanish groups the digits only from five up. An amount and its sign, or a number and its `%`, never split over two lines.

## Frontend

- **Styling:** CSS Modules and the CSS variables in `styles/tokens.css`. Every colour, size and radius comes from a variable, and no other CSS file writes a colour. Colour tokens are named for their role, such as `--inverse` for a surface that is dark in light mode and light in dark mode, so dark mode is a second set of values in a `:root[data-theme='dark']` block (Decision 26). The charts take their colours as `var()` (Decision 27).

## Decisions

- **Decision 27. Chart colours.** Recharts draws SVG with the colours it's given. It gets them as `var(--token)` strings, such as `var(--primary)`, so the browser works them out and the charts repaint when the mode changes. Nothing reads a token's value in JavaScript.

## What the mockups decide

The look follows **Mockup C, Spotlight** (`docs/mockups/c-spotlight.html`, with its screenshots beside it), chosen from three mockups of the dashboard and the pipeline that `docs/mockups/README.md` compares. The colour and type sections above match it, and so do the layout in [general.md](general.md) and each area's screens. The mockups show a computer's screen, so on a phone and a tablet each area's file decides the layout, with the same colours, type and cards. It settles these:

- **Sidebar:** light, on the page background with no panel. The tablet's rail follows it.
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
