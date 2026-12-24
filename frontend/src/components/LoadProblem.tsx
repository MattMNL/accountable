import { errorMessage } from '../api/client'
import { useText } from '../lib/language'
import type { en } from '../locales/en'
import { EmptyState } from './EmptyState'

/** When a page's data couldn't be loaded. The banner says more if the server has stopped. */
export function LoadProblem({ what, error }: { what: keyof typeof en.loadProblems; error: unknown }) {
  const t = useText()
  return <EmptyState message={t(`loadProblems.${what}`, { problem: errorMessage(error) })} />
}
