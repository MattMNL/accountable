import { describe, expect, it } from 'vitest'
import { problemText } from '../lib/problems'
import { chooseLanguage } from '../test/language'
import { makeProduct } from '../test/records'
import { productDefaults, productSchema } from './schema'

const WRONG_PRICE = 'Enter a price from $0.00 to $1,000,000.00, such as $49.50.'

function errors(values: Record<string, string>): Record<string, string> {
  const result = productSchema.safeParse({ name: 'Training day', description: '', unit_price_cents: '1450', ...values })
  if (result.success) return {}
  return Object.fromEntries(result.error.issues.map((issue) => [issue.path.join('.'), problemText(issue.message)]))
}

describe('the product form', () => {
  it('needs a name of at most 120 characters', () => {
    expect(errors({ name: '  ' })).toEqual({ name: 'Enter a name.' })
    expect(errors({ name: 'x'.repeat(121) })).toEqual({ name: 'Use 120 characters or fewer.' })
    expect(errors({ name: 'x'.repeat(120) })).toEqual({})
  })

  it('takes a description of at most 500 characters, or none', () => {
    expect(errors({ description: 'x'.repeat(501) })).toEqual({ description: 'Use 500 characters or fewer.' })
    expect(errors({ description: 'x'.repeat(500) })).toEqual({})
  })

  it('needs a price from $0.00 to $1,000,000.00', () => {
    for (const price of ['', 'free', '-1', '49.5', '49,50', '1000000.01']) {
      expect(errors({ unit_price_cents: price }), price).toEqual({ unit_price_cents: WRONG_PRICE })
    }
    for (const price of ['0', '$0.00', '49.50', '1,000,000.00']) expect(errors({ unit_price_cents: price }), price).toEqual({})
  })

  it('sends whole cents, a trimmed name, and an empty description as null', () => {
    expect(productSchema.parse({ name: ' Training day ', description: ' ', unit_price_cents: '$1,450.50' })).toEqual({
      name: 'Training day',
      description: null,
      unit_price_cents: 145_050,
    })
  })

  it('starts empty, or with the product, its price written the way the language reads it', () => {
    expect(productDefaults()).toEqual({ name: '', description: '', unit_price_cents: '' })
    const product = makeProduct({ name: 'Licence', description: null, unit_price_cents: 123_450 })
    expect(productDefaults(product)).toEqual({ name: 'Licence', description: '', unit_price_cents: '1234.50' })
    for (const language of ['nl', 'es'] as const) {
      chooseLanguage(language)
      const values = productDefaults(product)
      expect(values.unit_price_cents).toBe('1234,50')
      expect(productSchema.parse(values).unit_price_cents).toBe(123_450)
    }
  })
})
