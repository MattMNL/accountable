import { useRef } from 'react'

/** Radix gives the focus back only to its own trigger. Our dialogs are opened from buttons,
 * table rows and menus, so this remembers what had the focus and gives it back on close
 * (A11Y-5). If that element has gone, such as a deleted row, the focus goes to the page's main
 * part. In Safari it always does, because a tapped button there leaves the focus to that part.
 * It starts at the top of the page, so giving it the focus mustn't scroll to it. */
export function useReturnFocus() {
  const returnTo = useRef<HTMLElement | null>(null)
  return {
    onOpenAutoFocus: () => {
      const active = document.activeElement
      returnTo.current = active instanceof HTMLElement && active !== document.body ? active : null
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault()
      const main = document.getElementById('main')
      const target = returnTo.current?.isConnected ? returnTo.current : main
      returnTo.current = null
      target?.focus({ preventScroll: target === main })
    },
  }
}
