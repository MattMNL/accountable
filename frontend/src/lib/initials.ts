/** The initials on the menu's button, from the person's name (detail 26): the first letter of
 * the first and last words, so "Dana Ortiz" is "DO" and "Cher" is "C". A name taken from an email
 * address, such as "dana.ortiz", splits at its dots, dashes and underscores. */
export function initials(name: string): string {
  const words = name.split(/[\s._-]+/).filter(Boolean)
  const first = words[0]
  if (!first) return '?'
  const last = words.length > 1 ? words[words.length - 1] : undefined
  return [first, last]
    .filter((word): word is string => word !== undefined)
    .map((word) => firstLetter(word).toLocaleUpperCase())
    .join('')
}

/** The first letter as a reader sees it, so an accented letter or an emoji isn't cut in half. */
function firstLetter(word: string): string {
  const [segment] = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(word)
  return segment?.segment ?? ''
}
