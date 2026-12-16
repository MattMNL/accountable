import { z } from 'zod'
import type { Organization } from '../../api/types'
import { MESSAGES, optionalChoice, optionalText, requiredText, website } from '../../lib/forms'
import { INDUSTRIES } from '../../lib/meta'

/** ORG-1: a name, a website, an industry from the list and notes. */
export const organizationSchema = z.object({
  name: requiredText(120, MESSAGES.name),
  website,
  industry: optionalChoice(INDUSTRIES),
  notes: optionalText(5000),
})

export type OrganizationInput = z.input<typeof organizationSchema>
export type OrganizationValues = z.output<typeof organizationSchema>

export const ORGANIZATION_FIELDS = ['name', 'website', 'industry', 'notes'] as const

export function organizationDefaults(organization?: Organization): OrganizationInput {
  return {
    name: organization?.name ?? '',
    website: organization?.website ?? '',
    industry: organization?.industry ?? '',
    notes: organization?.notes ?? '',
  }
}
