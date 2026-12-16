import { Link } from 'react-router'
import type { Duplicate } from '../../api/types'
import { recordPath } from '../../lib/paths'

/** "Another organization already has this name: Halcyon Bank.", with a link to it. */
export function DuplicateMessage({ duplicate }: { duplicate: Duplicate }) {
  const at = duplicate.message.lastIndexOf(duplicate.name)
  const before = at >= 0 ? duplicate.message.slice(0, at) : `${duplicate.message} `
  const after = at >= 0 ? duplicate.message.slice(at + duplicate.name.length) : ''
  return (
    <>
      {before}
      <Link to={recordPath(duplicate)}>{duplicate.name}</Link>
      {after}
    </>
  )
}
