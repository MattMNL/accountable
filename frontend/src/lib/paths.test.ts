// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { apiPath, recordPath, shortWebsite, websiteAddress } from './paths'

describe('paths', () => {
  it("give a record's page and its place in the API", () => {
    expect(recordPath({ kind: 'organization', id: 3 })).toBe('/organizations/3')
    expect(recordPath({ kind: 'contact', id: 4 })).toBe('/contacts/4')
    expect(recordPath({ kind: 'deal', id: 12 })).toBe('/deals/12')
    expect(recordPath({ kind: 'product', id: 7 })).toBe('/products/7')
    expect(apiPath('product')).toBe('/api/products')
    expect(apiPath('deal', 12)).toBe('/api/deals/12')
    expect(apiPath('contact')).toBe('/api/contacts')
  })

  it('give a website as people type it, without "https://"', () => {
    expect(websiteAddress('https://www.halcyonbank.example/')).toBe('www.halcyonbank.example')
    expect(websiteAddress('HTTP://halcyon.example/about')).toBe('halcyon.example/about')
  })

  it('shorten a website to show it, without "www." unless that is its name', () => {
    expect(shortWebsite('https://www.halcyonbank.example/')).toBe('halcyonbank.example')
    expect(shortWebsite('https://WWW.halcyon.example/about')).toBe('halcyon.example/about')
    expect(shortWebsite('https://shop.halcyon.example')).toBe('shop.halcyon.example')
    expect(shortWebsite('https://www.com/about.html')).toBe('www.com/about.html')
  })
})
