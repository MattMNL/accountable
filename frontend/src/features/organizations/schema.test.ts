// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { problemText } from '../../lib/problems'
import { organizationSchema } from './schema'

function errors(values: Record<string, string>): Record<string, string> {
  const result = organizationSchema.safeParse({ name: 'Halcyon Bank', website: '', industry: '', notes: '', ...values })
  if (result.success) return {}
  return Object.fromEntries(result.error.issues.map((issue) => [issue.path.join('.'), problemText(issue.message)]))
}

describe('the organization form', () => {
  it('needs a name of at most 120 characters', () => {
    expect(errors({ name: '  ' })).toEqual({ name: 'Enter a name.' })
    expect(errors({ name: 'x'.repeat(121) })).toEqual({ name: 'Use 120 characters or fewer.' })
    expect(errors({ name: 'x'.repeat(120) })).toEqual({})
  })

  it('checks the website and adds https://', () => {
    expect(errors({ website: 'halcyon' })).toEqual({ website: 'Enter a web address like company.com.' })
    expect(organizationSchema.parse({ name: 'Halcyon Bank', website: 'halcyon.example', industry: '', notes: '' }).website).toBe(
      'https://halcyon.example',
    )
  })

  it('takes an industry only from the list', () => {
    expect(errors({ industry: 'Farming' })).toEqual({ industry: 'Choose one from the list.' })
    expect(errors({ industry: 'Healthcare' })).toEqual({})
  })

  it('limits notes to 5,000 characters', () => {
    expect(errors({ notes: 'x'.repeat(5001) })).toEqual({ notes: 'Use 5,000 characters or fewer.' })
  })

  it('sends empty fields as null', () => {
    expect(organizationSchema.parse({ name: ' Halcyon Bank ', website: '', industry: '', notes: ' ' })).toEqual({
      name: 'Halcyon Bank',
      website: null,
      industry: null,
      notes: null,
    })
  })
})
