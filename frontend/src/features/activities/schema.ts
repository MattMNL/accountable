import { z } from 'zod'
import type { ActivityType, TimelineEntry } from '../../api/types'
import { fromDateTimeInput, toDateTimeInput } from '../../lib/dates'
import { optionalDate, requiredChoice, requiredText } from '../../lib/forms'
import { ACTIVITY_TYPES } from '../../lib/meta'
import { problem } from '../../lib/problems'

/** ACT-1: a type, a description, when it happened and an optional follow-up date. */
export const activitySchema = z.object({
  type: requiredChoice(ACTIVITY_TYPES),
  description: requiredText(5000, 'enter_description'),
  occurred_at: z
    .string()
    .refine((value) => fromDateTimeInput(value) !== null, problem('enter_date_and_time'))
    .transform((value) => fromDateTimeInput(value) as string),
  follow_up_on: optionalDate,
})

export type ActivityInput = z.input<typeof activitySchema>
export type ActivityValues = z.output<typeof activitySchema>

export const ACTIVITY_FIELDS = ['type', 'description', 'occurred_at', 'follow_up_on'] as const

export function newActivityDefaults(type: ActivityType = 'note', now: Date = new Date()): ActivityInput {
  return { type, description: '', occurred_at: toDateTimeInput(now), follow_up_on: '' }
}

export function activityDefaults(entry: TimelineEntry): ActivityInput {
  return {
    type: entry.type ?? 'note',
    description: entry.description ?? '',
    occurred_at: toDateTimeInput(entry.occurred_at),
    follow_up_on: entry.follow_up_on ?? '',
  }
}
