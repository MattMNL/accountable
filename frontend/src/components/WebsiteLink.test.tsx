import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { WebsiteLink } from './WebsiteLink'

/** The address as it's drawn, with a | wherever it may go onto a second line. */
function drawn(url: string): string {
  const { unmount } = render(<WebsiteLink url={url} />)
  const html = screen.getByRole('link').innerHTML.replaceAll('<wbr>', '|')
  unmount()
  return html
}

describe('WebsiteLink', () => {
  it('links to the website, in a new tab, and shows its address without "https://" and "www."', () => {
    render(<WebsiteLink url="https://www.halcyonbank.example/" />)
    const link = screen.getByRole('link', { name: 'halcyonbank.example' })
    expect(link).toHaveAttribute('href', 'https://www.halcyonbank.example/')
    expect(link).toHaveAttribute('target', '_blank')
  })

  it('may go onto a second line after a dot or a slash', () => {
    expect(drawn('https://www.halcyonbank.example/')).toBe('halcyonbank.|example')
    expect(drawn('https://shop.halcyon.co.uk/about/team')).toBe('shop.|halcyon.|co.|uk/|about/|team')
  })
})
