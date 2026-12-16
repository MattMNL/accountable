import { useEffect } from 'react'

/** Sets the browser tab's title, such as "Deals · Accountable". */
export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · Accountable` : 'Accountable'
  }, [title])
}
