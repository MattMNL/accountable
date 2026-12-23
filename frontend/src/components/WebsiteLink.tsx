import { Fragment } from 'react'
import { shortWebsite } from '../lib/paths'

// Each part of an address with the dot or slash that ends it.
const PARTS = /[^./]+[./]?|[./]/g

/** A link to an organization's website, shown without its "https://" and "www.". A long address goes onto a second
 * line after a dot or a slash, and breaks inside a word only when that part alone is too wide. */
export function WebsiteLink({ url, className }: { url: string; className?: string }) {
  const parts = shortWebsite(url).match(PARTS) ?? []
  return (
    <a className={className} href={url} target="_blank" rel="noreferrer">
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 ? <wbr /> : null}
          {part}
        </Fragment>
      ))}
    </a>
  )
}
