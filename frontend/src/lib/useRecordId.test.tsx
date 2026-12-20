import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'
import { useRecordId } from './useRecordId'

function RecordId() {
  return <p>Record {String(useRecordId())}</p>
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/deals/:id" element={<RecordId />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('useRecordId', () => {
  it("reads the record's id from the address", () => {
    renderAt('/deals/12')
    expect(screen.getByText('Record 12')).toBeInTheDocument()
  })

  it('is null for an address that is not a positive whole number', () => {
    for (const path of ['/deals/new', '/deals/0', '/deals/-3', '/deals/1.5']) {
      const { unmount } = renderAt(path)
      expect(screen.getByText('Record null')).toBeInTheDocument()
      unmount()
    }
  })
})
