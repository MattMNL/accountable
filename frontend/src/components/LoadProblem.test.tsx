import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ApiError } from '../api/client'
import { LoadProblem } from './LoadProblem'

describe('LoadProblem', () => {
  it("says what couldn't be loaded, in the server's words", () => {
    render(<LoadProblem what="deals" error={new ApiError(500, 'The server replied 500.')} />)
    expect(screen.getByText("Couldn't load the deals. The server replied 500.")).toBeInTheDocument()
  })

  it('asks to try again after an error that is not from the server', () => {
    render(<LoadProblem what="pipeline" error={new TypeError('Failed to fetch')} />)
    expect(screen.getByText("Couldn't load the pipeline. Something went wrong. Try again.")).toBeInTheDocument()
  })
})
