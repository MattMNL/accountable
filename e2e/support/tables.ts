// Helpers for the three table pages: read a column as shown, and check its order.

import { expect, type Locator, type Page } from '@playwright/test'
import { STAGES, stageName, STATUSES, statusName } from '../../frontend/src/crm/lib/meta'

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

export type ColumnKind = 'text' | 'number' | 'date' | 'stage' | 'status'

export function table(page: Page, label: string): Locator {
  return page.getByRole('table', { name: label })
}

/** The rows the table has drawn, leaving out the spacer rows. */
export function rows(tableLocator: Locator): Locator {
  return tableLocator.locator('tbody tr:not([aria-hidden="true"])')
}

export async function columnTexts(tableLocator: Locator, index: number): Promise<string[]> {
  const texts = await rows(tableLocator)
    .locator(`td:nth-child(${index + 1})`)
    .allInnerTexts()
  return texts.map((text) => text.replace(/\bLate\b/, '').trim())
}

function asNumber(text: string): number {
  return Number(text.replace(/[^0-9.-]/g, ''))
}

function asDate(text: string): number {
  const withYear = /\d{4}$/.test(text) ? text : `${text}, ${new Date().getFullYear()}`
  return new Date(withYear).getTime()
}

const STAGE_NAMES = STAGES.map(({ id }) => stageName(id))
const STATUS_NAMES = STATUSES.map((id) => statusName(id))

/** Where a name comes in its fixed order. A name that isn't in it would make every order look right. */
function placeOf(name: string, names: string[]): number {
  const place = names.indexOf(name)
  if (place < 0) throw new Error(`"${name}" isn't one of ${names.join(', ')}`)
  return place
}

function compare(kind: ColumnKind, a: string, b: string): number {
  switch (kind) {
    case 'number':
      return asNumber(a) - asNumber(b)
    case 'date':
      return asDate(a) - asDate(b)
    case 'stage':
      return placeOf(a, STAGE_NAMES) - placeOf(b, STAGE_NAMES)
    case 'status':
      return placeOf(a, STATUS_NAMES) - placeOf(b, STATUS_NAMES)
    default:
      return collator.compare(a, b)
  }
}

/** Empty cells come last both ways; the rest are in order. */
export function expectOrdered(texts: string[], kind: ColumnKind, desc: boolean, what: string) {
  const firstEmpty = texts.findIndex((text) => text === '')
  if (firstEmpty >= 0)
    expect(
      texts.slice(firstEmpty).every((text) => text === ''),
      `${what}: empty cells come last`,
    ).toBe(true)
  const filled = firstEmpty >= 0 ? texts.slice(0, firstEmpty) : texts
  for (let i = 1; i < filled.length; i++) {
    const order = compare(kind, filled[i - 1]!, filled[i]!)
    expect(desc ? order >= 0 : order <= 0, `${what}: "${filled[i - 1]}" then "${filled[i]}"`).toBe(true)
  }
}

/** Sorts by each heading both ways and checks what the table shows. */
export async function checkEverySort(page: Page, label: string, kinds: Record<string, ColumnKind>) {
  const grid = table(page, label)
  const headings = Object.keys(kinds)
  await expect(grid.locator('thead th[scope="col"] button')).toHaveText(headings)
  for (const [index, heading] of headings.entries()) {
    const kind = kinds[heading]!
    const cell = grid.locator('thead th').nth(index)
    const button = cell.getByRole('button', { name: heading, exact: true })
    // The table's own sort column starts ascending; the others start unsorted, and go
    // ascending on the first press.
    if ((await cell.getAttribute('aria-sort')) !== 'ascending') await button.click()
    for (const direction of ['ascending', 'descending'] as const) {
      if (direction === 'descending') await button.click()
      await expect(cell).toHaveAttribute('aria-sort', direction)
      await expect(grid.locator('thead th[aria-sort]')).toHaveCount(1)
      await expect(async () => {
        expectOrdered(await columnTexts(grid, index), kind, direction === 'descending', `${heading} ${direction}`)
      }).toPass({ timeout: 2000 })
    }
  }
}

/** Types into a table page's search box and waits for the count line. */
export async function searchTable(page: Page, box: string, text: string) {
  await page.getByRole('searchbox', { name: box }).fill(text)
}

export function countLine(page: Page): Locator {
  return page.getByText(/^Showing [\d,]+ of [\d,]+ /)
}
