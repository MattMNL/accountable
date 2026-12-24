// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { problemText } from '../../lib/problems'
import { contactSchema } from './schema'

const VALID = { first_name: 'Grace', last_name: '', email: '', phone: '', job_title: '', organization_id: '', status: 'lead' }

function errors(values: Record<string, string>): Record<string, string> {
  const result = contactSchema.safeParse({ ...VALID, ...values })
  if (result.success) return {}
  return Object.fromEntries(result.error.issues.map((issue) => [issue.path.join('.'), problemText(issue.message)]))
}

describe('the contact form', () => {
  it('needs a first name and nothing else', () => {
    expect(errors({ first_name: ' ' })).toEqual({ first_name: 'Enter a first name.' })
    expect(errors({})).toEqual({})
  })

  it('limits names to 60 characters', () => {
    expect(errors({ first_name: 'x'.repeat(61) })).toEqual({ first_name: 'Use 60 characters or fewer.' })
    expect(errors({ last_name: 'x'.repeat(61) })).toEqual({ last_name: 'Use 60 characters or fewer.' })
    expect(errors({ job_title: 'x'.repeat(121) })).toEqual({ job_title: 'Use 120 characters or fewer.' })
  })

  it('checks the email', () => {
    expect(errors({ email: 'grace@' })).toEqual({ email: 'Enter an email like name@company.com.' })
    expect(errors({ email: 'grace.liu@halcyon.example' })).toEqual({})
  })

  it('takes a status only from the list', () => {
    expect(errors({ status: 'friend' })).toEqual({ status: 'Choose one from the list.' })
  })

  it('saves a contact without an organization', () => {
    expect(contactSchema.parse(VALID)).toEqual({
      first_name: 'Grace',
      last_name: null,
      email: null,
      phone: null,
      job_title: null,
      organization_id: null,
      status: 'lead',
    })
    expect(contactSchema.parse({ ...VALID, organization_id: '7' }).organization_id).toBe(7)
  })
})
