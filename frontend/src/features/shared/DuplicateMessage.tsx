import { Link } from 'react-router'
import type { Duplicate } from '../../api/types'
import { useText } from '../../lib/language'
import { recordPath } from '../../lib/paths'
import { problemText } from '../../lib/problems'

/** "Another organization already has this name: Halcyon Bank.", with a link to it. */
export function DuplicateMessage({ duplicate }: { duplicate: Duplicate }) {
  useText()
  const message = problemText(duplicate.message)
  const at = message.lastIndexOf(duplicate.name)
  const before = at >= 0 ? message.slice(0, at) : `${message} `
  const after = at >= 0 ? message.slice(at + duplicate.name.length) : ''
  return (
    <>
      {before}
      <Link to={recordPath(duplicate)}>{duplicate.name}</Link>
      {after}
    </>
  )
}
