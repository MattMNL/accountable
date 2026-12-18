import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Panel } from './Panel'

describe('Panel', () => {
  it('is a region named by its title, with a count and an action', () => {
    render(
      <Panel title="Contacts" count={1204} action={<button type="button">Add contact</button>}>
        <p>Grace Liu</p>
      </Panel>,
    )
    const panel = screen.getByRole('region', { name: /^Contacts/ })
    expect(within(panel).getByRole('heading')).toHaveTextContent('Contacts1,204')
    expect(within(panel).getByRole('button', { name: 'Add contact' })).toBeInTheDocument()
    expect(within(panel).getByText('Grace Liu')).toBeInTheDocument()
  })

  it('leaves out the count when it is not given', () => {
    render(
      <Panel title="Notes">
        <p>None yet</p>
      </Panel>,
    )
    expect(screen.getByRole('heading')).toHaveTextContent(/^Notes$/)
  })
})
