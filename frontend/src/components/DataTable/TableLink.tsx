import type { ReactNode } from 'react'

/** A link in a table cell, such as a contact's name. DataTable sends its clicks to the router. */
export function TableLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a href={to} data-table-link="">
      {children}
    </a>
  )
}
