import { Link } from 'react-router'
import type { Duplicate } from '../api/types'
import { useText } from '../lib/language'
import { recordPath } from '../lib/paths'
import { problemAroundName, problemText } from '../lib/problems'

/** "Another organization already has this name: Halcyon Bank.", with a link to it. */
export function DuplicateMessage({ duplicate }: { duplicate: Duplicate }) {
  useText()
  const [before, after] = problemAroundName(duplicate.message, duplicate.name) ?? [`${problemText(duplicate.message)} `, '']
  return (
    <>
      {before}
      <Link to={recordPath(duplicate)}>{duplicate.name}</Link>
      {after}
    </>
  )
}
