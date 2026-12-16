import { errorMessage } from '../api/client'
import { EmptyState } from './EmptyState'

/** When a page's data couldn't be loaded. The banner says more if the server has stopped. */
export function LoadProblem({ what, error }: { what: string; error: unknown }) {
  return <EmptyState message={`Couldn't load the ${what}. ${errorMessage(error)}`} />
}
