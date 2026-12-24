import type { FieldValues, Path, UseFormSetError, UseFormSetFocus } from 'react-hook-form'
import { ApiError, errorProblem } from '../api/client'
import type { Duplicate } from '../api/types'

export type SaveProblem = {
  /** A problem that isn't about one of the form's fields, for `problemText`. */
  general: string | null
  /** The record that already has this name or email (409). */
  duplicate: Duplicate | null
}

/** Puts the server's errors under their fields and moves the focus to the first of them.
 * `fields` lists the form's fields in the order they appear. */
export function showServerErrors<T extends FieldValues>(
  error: unknown,
  form: { setError: UseFormSetError<T>; setFocus: UseFormSetFocus<T> },
  fields: readonly Path<T>[],
): SaveProblem {
  if (!(error instanceof ApiError) || error.serverDown) return { general: errorProblem(error), duplicate: null }
  const leftOver: string[] = []
  for (const [field, message] of Object.entries(error.errors)) {
    if (fields.includes(field as Path<T>)) form.setError(field as Path<T>, { type: 'server', message })
    else leftOver.push(message)
  }
  const first = fields.find((field) => field in error.errors)
  if (first) form.setFocus(first)
  const general = leftOver[0] ?? (Object.keys(error.errors).length === 0 ? error.message : null)
  return { general, duplicate: error.duplicate ?? null }
}
