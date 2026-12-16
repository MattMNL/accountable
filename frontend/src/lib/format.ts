// Money, counts and percentages, in the spec's formats ("Words and formats").

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const axisMoney = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/** "$48,500": whole dollars, always with the sign (GEN-5). */
export function formatMoney(value: number): string {
  return money.format(Math.round(value))
}

/** "$50K", "$1.2M": only on chart axes. */
export function formatAxisMoney(value: number): string {
  return axisMoney.format(value)
}

/** "3,000" */
export function formatNumber(value: number): string {
  return number.format(value)
}

export type Noun = { one: string; many: string }

export function noun(one: string, many = `${one}s`): Noun {
  return { one, many }
}

/** "1 deal", "3 deals", "3,000 contacts" */
export function formatCount(count: number, word: Noun | string): string {
  const { one, many } = typeof word === 'string' ? noun(word) : word
  return `${formatNumber(count)} ${count === 1 ? one : many}`
}

/** "25%" */
export function formatPercent(value: number): string {
  return `${formatNumber(value)}%`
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
