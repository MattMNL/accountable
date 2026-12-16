// The design tokens in tokens.css, for the few places that need a colour as a value rather than
// in CSS, such as a chart's lines. They're read once from the page.

const cache = new Map<string, string>()

/** A token's value, such as "#06D6A0" for "--primary". Empty when the page has no styles. */
export function token(name: `--${string}`): string {
  const known = cache.get(name)
  if (known !== undefined) return known
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  if (value) cache.set(name, value)
  return value
}
