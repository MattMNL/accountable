import { useRef } from 'react'

/** Radix gives the focus back only to its own trigger. Our dialogs are opened from buttons,
 * table rows and menus, so this remembers what had the focus and gives it back on close
 * (A11Y-5). If that element has gone, such as a deleted row, the focus goes to the page. */
export function useReturnFocus() {
  const returnTo = useRef<HTMLElement | null>(null)
  return {
    onOpenAutoFocus: () => {
      const active = document.activeElement
      returnTo.current = active instanceof HTMLElement && active !== document.body ? active : null
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault()
      const target = returnTo.current
      returnTo.current = null
      if (target?.isConnected) target.focus()
      else document.getElementById('main')?.focus()
    },
  }
}
