import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { Tooltip } from 'radix-ui'
import type { ReactNode } from 'react'
import { ToastProvider } from './Toasts'

/** How long a pointer rests on a control before its tooltip shows. */
export const TOOLTIP_DELAY = 400

/** Everything the pages need around them: the query cache, tooltips and toasts. */
export function Providers({ client, children }: { client: QueryClient; children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <Tooltip.Provider delayDuration={TOOLTIP_DELAY}>
        <ToastProvider>{children}</ToastProvider>
      </Tooltip.Provider>
    </QueryClientProvider>
  )
}
