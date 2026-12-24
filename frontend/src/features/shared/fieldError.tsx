import type { ReactNode } from 'react'
import type { FieldErrors, FieldValues } from 'react-hook-form'
import type { Duplicate } from '../../api/types'
import { problemText } from '../../lib/problems'
import { DuplicateMessage } from './DuplicateMessage'

/** A field's error: the duplicate's message with its link, or the field's own problem, in words.
 * The form that shows it uses useText, so that it draws again in a new language. */
export function fieldError<T extends FieldValues>(errors: FieldErrors<T>, field: string, duplicate: Duplicate | null): ReactNode {
  if (duplicate && duplicate.field === field) return <DuplicateMessage duplicate={duplicate} />
  const message = errors[field]?.message
  return typeof message === 'string' ? problemText(message) : undefined
}
