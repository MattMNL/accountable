import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { SearchBox } from './SearchBox'

function Search() {
  const [text, setText] = useState('')
  return (
    <>
      <SearchBox label="Search contacts" value={text} onChange={setText} />
      <p>Looking for {text || 'everyone'}</p>
    </>
  )
}

describe('SearchBox', () => {
  it('is named by its label and passes on what is typed', async () => {
    render(<Search />)
    const box = screen.getByRole('searchbox', { name: 'Search contacts' })
    expect(box).toHaveAttribute('placeholder', 'Search contacts')
    await userEvent.setup().type(box, 'grace')
    expect(screen.getByText('Looking for grace')).toBeInTheDocument()
  })
})
