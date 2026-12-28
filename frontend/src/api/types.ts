// The API's types that every area's records share, written by hand to match backend/accountable/schemas.py. Each area
// has its own beside its code. Dates are "2026-12-15" strings and times are UTC strings ending in "Z".
import type { RecordKind } from '../lib/paths'

export type Ref = { kind: RecordKind; id: number; name: string }

/** Who added a record and who last changed it, and when (WHO-2). */
export type Stamped = {
  created_at: string
  updated_at: string
  created_by_name: string
  updated_by_name: string
}

/** The 409 reply's existing record, so a form can link to it. The client makes its message a problem, for
 * `problemText`. */
export type Duplicate = Ref & { field: string; message: string }
