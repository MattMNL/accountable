import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { formatFullMoment, formatMoment } from '../lib/dates'
import { AddedBy } from './AddedBy'

describe('AddedBy (WHO-2)', () => {
  it('names who added the record and who last changed it, and when', () => {
    render(
      <dl>
        <AddedBy
          record={{
            created_at: '2026-11-01T09:00:00Z',
            created_by_name: 'Sample data',
            updated_at: '2026-12-03T14:15:00Z',
            updated_by_name: 'Dana Ortiz',
          }}
        />
      </dl>,
    )
    const added = screen.getByText('Added by').nextElementSibling as HTMLElement
    expect(added).toHaveTextContent(`Sample data${formatMoment('2026-11-01T09:00:00Z')}`)
    const changed = screen.getByText('Last changed by').nextElementSibling as HTMLElement
    expect(changed).toHaveTextContent(`Dana Ortiz${formatMoment('2026-12-03T14:15:00Z')}`)
    expect(changed.querySelector('time')).toHaveAttribute('title', formatFullMoment('2026-12-03T14:15:00Z'))
  })
})
