import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { usePageTitle } from './usePageTitle'

function Page({ title }: { title?: string }) {
  usePageTitle(title)
  return null
}

describe('usePageTitle', () => {
  it("names the browser tab after the page, or the app alone while there's no title", () => {
    const { rerender } = render(<Page title="Deals" />)
    expect(document.title).toBe('Deals · Accountable')
    rerender(<Page />)
    expect(document.title).toBe('Accountable')
  })
})
