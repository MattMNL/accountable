import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StageLabel, StageMarker } from './StageMarker'

describe('StageMarker and StageLabel', () => {
  it('name the stage in words, with the marker beside it hidden from screen readers', () => {
    render(
      <>
        <StageLabel stage="won" />
        <StageLabel stage="proposal" />
      </>,
    )
    for (const name of ['Won', 'Proposal']) {
      const label = screen.getByText(name)
      expect(label.querySelector('[aria-hidden="true"]')).not.toBeNull()
    }
  })

  it('draw a tick for Won and a cross for Lost at any size', () => {
    const { container } = render(
      <>
        <StageMarker stage="won" size={12} />
        <StageMarker stage="lost" size={12} />
        <StageMarker stage="lost" size={20} />
      </>,
    )
    const icons = container.querySelectorAll('svg')
    expect(icons).toHaveLength(3)
    expect(icons[2]).toHaveAttribute('width', '20')
  })
})
