# Products

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

The price list: what the business sells, and what each thing costs. It gives everyone the same price to quote. Quotes and invoices will use it later; today nothing is linked to a product.

## Rules in detail

- **Detail 30. Archived products.** Archiving takes a product off the price list without losing it.
  - An archived product isn't in the Products table until you choose "Archived", and the top bar's search doesn't find it (detail 20). Its page still opens, and says that it's archived.
  - It can be edited like any other, and restored at any time.
  - It keeps its name, so no other product can take it (detail 18), and restoring one never makes a duplicate.

## Requirements

- **PROD-1** A product has:
  - a name: required, at most 120 characters, and not the same as another product's, archived ones included, ignoring capitals
  - a description: optional, at most 500 characters
  - a unit price: required, in US dollars and cents from $0.00 to $1,000,000.00, typed the way the chosen language writes it (detail 29)
  - whether it's active. A new product is, until it's archived
- **PROD-2** The table shows Name, Description, Unit price and Added by (WHO-2). A filter above it shows Active or Archived, each with its count, and starts on Active. It's sorted by name at first.
- **PROD-3** Anyone can add and edit a product, with a form that has its name, description and unit price (TBL-3, TBL-4, TBL-6).
- **PROD-4** A product's page shows its details, and has Edit, and Archive or Restore. It has no timeline, because nothing is logged on a product.
- **PROD-5** A product is archived, never deleted. Archive and Restore are on each row or card and on the product's page.
  - Neither asks first, because each undoes the other. A message says "Product archived" or "Product restored".
  - Each counts as a change, so it sets who last changed the product (detail 27).

## Data model

**products**

| Column | Type | Rules |
|---|---|---|
| id | integer | primary key |
| name | text | required, ≤ 120, unique on `lower(name)` |
| description | text | optional, ≤ 500 |
| unit_price_cents | integer | required, whole cents, 0 to 100,000,000 |
| is_active | boolean | true by default, false once it's archived |
| created_at, updated_at | datetime | set by the server |

It also has `created_by` and `updated_by`, like every record (Decision 32).

## Decisions

- **Decision 49. Prices are whole cents.** A price is stored, sent and checked as a whole number of cents, so $49.50 is 4950, and no decimal is ever stored or added up.
  - The column's name says cents, because a deal's `value` is in whole dollars.
  - The form turns what's typed into cents from its digits, without working with decimals on the way. The page divides by 100 only to write the price. The API takes whole cents and refuses anything else.
  - The highest price is 100,000,000 cents, which fits an ordinary integer column on both databases.

## Screens

- **The Products page** has the tables' layout ([tables.md](tables.md)), with Archive in place of Delete on each row or card, and Restore on the archived ones. The filter is called "Status".
- **After Archive or Restore** in the table, the product leaves the list and the counts change. The focus goes to the next product's name, to the one before it after the last product, or to "Add product" when none is left. If you've moved the focus elsewhere in the meantime, it stays there. On the product's page one button takes the other's place and keeps the focus.
- **A double click** on Archive or Restore counts as one press, so it never archives the product that takes the row's place, or undoes itself on the product's page. Pressing the button again while the first press is being saved does nothing.
- **A product's page** has a "Back to Products" link, the name as its title, the unit price under it, with an "Archived" pill beside it when it's archived, and the buttons. Below is one panel, Details, across the page's width in every layout: the unit price, the description, "Added by" and "Last changed by".
- **A name that's taken** says which product has it, with a link to its page (Decision 4). When that product is archived the message says so, because it isn't in the list you were looking at.
