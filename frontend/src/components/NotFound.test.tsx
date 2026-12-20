import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../test/render'
import { NotFound } from './NotFound'

describe('NotFound', () => {
  it('says the page is not here and links to the dashboard', () => {
    renderWithProviders(<NotFound />)
    expect(screen.getByRole('heading', { name: "This page isn't here" })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/')
    expect(document.title).toBe("This page isn't here · Accountable")
  })

  it('names the kind of record that is missing', () => {
    renderWithProviders(<NotFound what="deal" />)
    expect(screen.getByRole('heading', { name: "This deal isn't here" })).toBeInTheDocument()
  })
})
