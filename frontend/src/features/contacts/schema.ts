import { z } from 'zod'
import type { Contact } from '../../api/types'
import { email, MESSAGES, optionalId, optionalText, requiredChoice, requiredText } from '../../lib/forms'
import { STATUSES } from '../../lib/meta'

/** CON-1: a first name, the rest optional, and a status that starts at Lead. */
export const contactSchema = z.object({
  first_name: requiredText(60, MESSAGES.firstName),
  last_name: optionalText(60),
  email,
  phone: optionalText(60),
  job_title: optionalText(120),
  organization_id: optionalId,
  status: requiredChoice(STATUSES.map((s) => s.id)),
})

export type ContactInput = z.input<typeof contactSchema>
export type ContactValues = z.output<typeof contactSchema>

export const CONTACT_FIELDS = ['first_name', 'last_name', 'email', 'phone', 'job_title', 'organization_id', 'status'] as const

/** The form's starting values: the contact's own, or empty ones for a new contact, which can
 * start at an organization, such as the one whose page it's added from. */
export function contactDefaults(contact?: Contact, defaults: { organization_id?: number } = {}): ContactInput {
  if (contact) return contactValues(contact)
  return {
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    job_title: '',
    organization_id: defaults.organization_id ? String(defaults.organization_id) : '',
    status: 'lead',
  }
}

function contactValues(contact: Contact): ContactInput {
  return {
    first_name: contact.first_name,
    last_name: contact.last_name ?? '',
    email: contact.email ?? '',
    phone: contact.phone ?? '',
    job_title: contact.job_title ?? '',
    organization_id: contact.organization_id ? String(contact.organization_id) : '',
    status: contact.status,
  }
}
