// Money, counts and percentages, written the chosen language's way, in the spec's formats ("Words and formats",
// Decision 44). A component that shows one uses useText too, so that it draws again in a new language.
import { perLanguage, t } from './language'

// The narrow symbol is a plain "$" in every language, where Spanish would write "US$".
const DOLLARS = { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' } as const

const money = perLanguage((locale) => new Intl.NumberFormat(locale, { ...DOLLARS, maximumFractionDigits: 0 }))
// The currency's own two decimals, always.
const price = perLanguage((locale) => new Intl.NumberFormat(locale, DOLLARS))
const typedPrice = perLanguage((locale) => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, useGrouping: false }))
const axisMoney = perLanguage((locale) => new Intl.NumberFormat(locale, { ...DOLLARS, notation: 'compact', maximumFractionDigits: 1 }))
const number = perLanguage((locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }))
const decimal = perLanguage((locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 3, useGrouping: false }))
const percent = perLanguage((locale) => new Intl.NumberFormat(locale, { style: 'unit', unit: 'percent', maximumFractionDigits: 0 }))

/** "$48,500", "$ 48.500" or "48.500 $": whole dollars, always with the sign (GEN-5). */
export function formatMoney(value: number): string {
  return money().format(Math.round(value))
}

/** "$49.50", "$ 49,50" or "49,50 $": a price kept in whole cents, always with both decimals (Decision 49). */
export function formatPrice(cents: number): string {
  return price().format(cents / 100)
}

/** "49.50" or "49,50": a price as its form field starts, which `readCents` reads back. */
export function priceToEdit(cents: number): string {
  return typedPrice().format(cents / 100)
}

/** "$50K", "$1.2M": only on chart axes. */
export function formatAxisMoney(value: number): string {
  return axisMoney().format(value)
}

/** "3,000" or "3.000" */
export function formatNumber(value: number): string {
  return number().format(value)
}

/** "8.875" or "8,875", with up to three decimals and no zeros at the end, as readDecimal reads it (detail 32). */
export function formatDecimal(value: number): string {
  return decimal().format(value)
}

/** What can be counted. */
export type Counted = 'deal' | 'openDeal' | 'contact' | 'organization' | 'activity' | 'product'

/** "1 deal", "3 deals", "3,000 contacts" */
export function formatCount(count: number, kind: Counted): string {
  return t(`counts.${kind}`, { count })
}

/** "25%" or "25 %" */
export function formatPercent(value: number): string {
  return percent().format(value)
}

/** "JD" for "Jane Doe", "J" for "Jane". */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}
