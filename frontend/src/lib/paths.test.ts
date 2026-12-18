// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { apiPath, recordPath, shortWebsite } from './paths'

describe('paths', () => {
  it("give a record's page and its place in the API", () => {
    expect(recordPath({ kind: 'organization', id: 3 })).toBe('/organizations/3')
    expect(recordPath({ kind: 'contact', id: 4 })).toBe('/contacts/4')
    expect(recordPath({ kind: 'deal', id: 12 })).toBe('/deals/12')
    expect(apiPath('deal', 12)).toBe('/api/deals/12')
    expect(apiPath('contact')).toBe('/api/contacts')
  })

  it('shorten a website to its host and path', () => {
    expect(shortWebsite('https://www.halcyonbank.example/')).toBe('www.halcyonbank.example')
    expect(shortWebsite('HTTP://halcyon.example/about')).toBe('halcyon.example/about')
  })
})
