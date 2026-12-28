// The kinds of page, in each language, for the tests that go through all of them.

import type { APIRequestContext, Page } from '@playwright/test'
import { en } from '../../frontend/src/locales/en'
import { es } from '../../frontend/src/locales/es'
import { nl } from '../../frontend/src/locales/nl'
import { getJson, type Contact, type Deal, type Organization, type Product } from './api'
import { expect } from './fixtures'

/** Everything the app says, by language. */
export const TEXTS = { en, nl, es }

/** Every kind of page, with its heading. */
export async function everyPage(
  request: APIRequestContext,
  language: keyof typeof TEXTS = 'en',
): Promise<[path: string, heading: string][]> {
  const { pages } = TEXTS[language]
  const organization = (await getJson<Organization[]>(request, '/api/organizations'))[0]!
  const contact = (await getJson<Contact[]>(request, '/api/contacts')).find((c) => c.organization_id)!
  const deal = (await getJson<Deal[]>(request, '/api/deals')).find((d) => d.main_contact_id)!
  // An archived product's page has the most on it: the pill beside the price.
  const product = (await getJson<Product[]>(request, '/api/products')).find((p) => !p.is_active)!
  return [
    ['/', pages.dashboard],
    ['/pipeline', pages.pipeline],
    ['/deals', pages.deals],
    ['/contacts', pages.contacts],
    ['/organizations', pages.organizations],
    ['/products', pages.products],
    [`/organizations/${organization.id}`, organization.name],
    [`/contacts/${contact.id}`, contact.name],
    [`/deals/${deal.id}`, deal.name],
    [`/products/${product.id}`, product.name],
    ['/settings', pages.settings],
  ]
}

/** Waits until nothing on the page is loading. The title of Settings shows before its form does, and the grey shapes only
 * after 300 ms, so without its form a check could pass on an empty page. */
export async function expectLoaded(page: Page, path: string) {
  if (path === '/settings') await expect(page.locator('main form')).toBeVisible()
  await expect(page.getByRole('status', { name: /^(Loading|Cargando)|laden$/i })).toHaveCount(0)
}

/** Opens a page and waits until nothing on it is loading. */
export async function openPage(page: Page, path: string, heading: string) {
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
  await expectLoaded(page, path)
}

/** Opens Settings and has a wrong value refused in each field that can have one, so that all the messages show. */
export async function refuseSettings(page: Page, language: keyof typeof TEXTS = 'en') {
  const { pages, settings, fields, actions } = TEXTS[language]
  await openPage(page, '/settings', pages.settings)
  const wrong = [
    [settings.companyName, ''],
    [settings.address, 'x'.repeat(501)],
    [fields.email, 'nobody'],
    [settings.taxRate, '150'],
    [settings.paymentTerms, '400'],
    [settings.quotePrefix, 'QT 1'],
    [settings.invoicePrefix, 'INV 1'],
  ] as const
  // A required field's name goes on with "Required".
  const field = (label: string) => page.getByRole('textbox', { name: label })
  for (const [label, value] of wrong) await field(label).fill(value)
  await page.getByRole('button', { name: actions.save, exact: true }).click()
  await expect(page.locator('main [aria-invalid="true"]')).toHaveCount(wrong.length)
}
