import type { RecordKind } from '../api/types'

const ROOTS: Record<RecordKind, string> = {
  organization: '/organizations',
  contact: '/contacts',
  deal: '/deals',
}

const PLURALS: Record<RecordKind, string> = {
  organization: 'organizations',
  contact: 'contacts',
  deal: 'deals',
}

/** The page that lists a kind of record, such as "/deals". */
export function listPath(kind: RecordKind): string {
  return ROOTS[kind]
}

/** A record's page, such as "/deals/12". */
export function recordPath(ref: { kind: RecordKind; id: number }): string {
  return `${ROOTS[ref.kind]}/${ref.id}`
}

/** A record's place in the API, such as "/api/deals/12". */
export function apiPath(kind: RecordKind, id?: number): string {
  return id === undefined ? `/api/${PLURALS[kind]}` : `/api/${PLURALS[kind]}/${id}`
}

/** A website as people type it: "www.halcyonbank.example" for "https://www.halcyonbank.example/". */
export function websiteAddress(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '')
}

/** A website as the app shows it: "halcyonbank.example". "www.com" stays whole, as its "www" is the name. */
export function shortWebsite(url: string): string {
  return websiteAddress(url).replace(/^www\.(?=[^/]*\.)/i, '')
}
