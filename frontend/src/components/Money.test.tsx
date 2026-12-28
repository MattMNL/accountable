import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { chooseLanguage } from '../test/language'
import { Money, Price } from './Money'

describe('Money', () => {
  it('shows whole dollars with commas', () => {
    render(
      <>
        <Money value={48500} />
        <Money value={1250000} className="total" />
      </>,
    )
    expect(screen.getByText('$48,500')).toBeInTheDocument()
    expect(screen.getByText('$1,250,000')).toBeInTheDocument()
  })
})

describe('Price', () => {
  it('shows dollars and both cents from whole cents, and changes with the language', () => {
    const { container } = render(
      <>
        <Price cents={4950} />
        <Price cents={120000} className="total" />
      </>,
    )
    const shown = () => [...container.children].map((price) => price.textContent?.replace('\u00a0', ' '))
    expect(shown()).toEqual(['$49.50', '$1,200.00'])
    chooseLanguage('nl')
    expect(shown()).toEqual(['$ 49,50', '$ 1.200,00'])
    chooseLanguage('es')
    expect(shown()).toEqual(['49,50 $', '1200,00 $'])
  })
})
