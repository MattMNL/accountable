import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { serveApi } from './test/fetch'

afterEach(() => {
  vi.unstubAllGlobals()
  // Each test loads the entry point afresh, as a page load would.
  vi.resetModules()
  document.body.innerHTML = ''
})

describe('the entry point', () => {
  it("starts the app in the page's #root element", async () => {
    serveApi(() => undefined)
    document.body.innerHTML = '<div id="root"></div>'
    await import('./main')
    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: /^Dashboard/ })).toBeInTheDocument()
  })

  it('stops with a clear error on a page without a #root element', async () => {
    await expect(import('./main')).rejects.toThrow('The page has no #root element.')
  })
})
