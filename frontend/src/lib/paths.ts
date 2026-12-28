/** Every area's kinds of record, each with its name in the address of its pages and in the API. A new area adds its own
 * here, and the type check then says which texts the catalogues need for it (Decision 47). */
const FOLDERS = { organization: 'organizations', contact: 'contacts', deal: 'deals', product: 'products' } as const

export type RecordKind = keyof typeof FOLDERS

/** The page that lists a kind of record, such as "/deals". */
export function listPath(kind: RecordKind): string {
  return `/${FOLDERS[kind]}`
}

/** A record's page, such as "/deals/12". */
export function recordPath(ref: { kind: RecordKind; id: number }): string {
  return `${listPath(ref.kind)}/${ref.id}`
}

/** A record's place in the API, such as "/api/deals/12". */
export function apiPath(kind: RecordKind, id?: number): string {
  return id === undefined ? `/api/${FOLDERS[kind]}` : `/api/${FOLDERS[kind]}/${id}`
}

/** A website as people type it: "www.halcyonbank.example" for "https://www.halcyonbank.example/". */
export function websiteAddress(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '')
}

/** A website as the app shows it: "halcyonbank.example". "www.com" stays whole, as its "www" is the name. */
export function shortWebsite(url: string): string {
  return websiteAddress(url).replace(/^www\.(?=[^/]*\.)/i, '')
}
