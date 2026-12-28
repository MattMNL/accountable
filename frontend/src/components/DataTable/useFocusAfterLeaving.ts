import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react'

type Leaving = {
  id: string
  /** Its place in the list as it was last drawn, counted from 0. */
  place: number
  /** What had the focus when its button was pressed: the button, or in Safari the page's main part. */
  focused: Element | null
}

/** Moves the focus when a row leaves the list by its own button, as an archived product does. Rows and cards are drawn
 * by their place, so that button now belongs to the next record, and a second press would archive that one too. The focus
 * goes to the name of the record that took the row's place, to the one before it after the last row, or to `whenEmpty`
 * when none is left. If the person has moved it elsewhere in the meantime, it stays there.
 *
 * Returns a function to call with a row's id as its button is pressed. */
export function useFocusAfterLeaving(
  listRef: RefObject<HTMLElement | null>,
  shown: readonly { id: string }[],
  whenEmpty: RefObject<HTMLElement | null> | undefined,
): (id: string) => void {
  const leaving = useRef<Leaving | null>(null)
  const latest = useRef(shown)

  useLayoutEffect(() => {
    latest.current = shown
    const row = leaving.current
    if (!row) return
    const place = shown.findIndex(({ id }) => id === row.id)
    if (place >= 0) {
      row.place = place
      return
    }
    leaving.current = null
    // The last row takes its button with it, which leaves the focus to the page's body.
    const { activeElement } = document
    if (activeElement !== row.focused && activeElement !== document.body) return
    const next = Math.min(row.place, shown.length - 1)
    const name = listRef.current?.querySelector<HTMLElement>(`[data-place="${next}"] a[data-table-link]`)
    const target = shown.length === 0 ? whenEmpty?.current : name
    target?.focus()
  }, [shown, listRef, whenEmpty])

  return useCallback((id: string) => {
    const place = latest.current.findIndex((row) => row.id === id)
    leaving.current = { id, place, focused: document.activeElement }
  }, [])
}
