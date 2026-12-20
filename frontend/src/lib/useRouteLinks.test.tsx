import { fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useRouteLinks } from './useRouteLinks'

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

function List({ shown }: { shown: boolean }) {
  const ref = useRef<HTMLUListElement>(null)
  useRouteLinks(ref, 'a[data-route]', shown)
  if (!shown) return <p>Loading</p>
  return (
    <ul ref={ref}>
      <li>
        <a href="/deals/7" data-route="">
          <span>Northwind renewal</span>
        </a>
      </li>
      <li>
        <a href="/deals/8">Harbour expansion</a>
      </li>
      <li>Not a link</li>
    </ul>
  )
}

function renderList(shown = true) {
  const view = render(
    <MemoryRouter initialEntries={['/pipeline']}>
      <Where />
      <List shown={shown} />
    </MemoryRouter>,
  )
  const rerender = (next: boolean) =>
    view.rerender(
      <MemoryRouter initialEntries={['/pipeline']}>
        <Where />
        <List shown={next} />
      </MemoryRouter>,
    )
  return { rerender }
}

// jsdom can't follow a link itself, so the page stops what the router leaves to the browser.
function stopBrowserNavigation(event: MouseEvent) {
  event.preventDefault()
}

describe('useRouteLinks', () => {
  beforeEach(() => {
    document.addEventListener('click', stopBrowserNavigation)
  })
  afterEach(() => {
    document.removeEventListener('click', stopBrowserNavigation)
  })

  it("sends a plain click on one of the list's links to the router", () => {
    renderList()
    fireEvent.click(screen.getByText('Northwind renewal'))
    expect(screen.getByTestId('where')).toHaveTextContent('/deals/7')
  })

  it('leaves a click with a modifier key, or a middle click, to the browser to open a new tab', () => {
    renderList()
    const link = screen.getByText('Northwind renewal')
    for (const modifier of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
      fireEvent.click(link, modifier)
      expect(screen.getByTestId('where')).toHaveTextContent('/pipeline')
    }
  })

  it('leaves alone a click on other links, on text that is not a link, and one already handled', () => {
    renderList()
    fireEvent.click(screen.getByRole('link', { name: 'Harbour expansion' }))
    fireEvent.click(screen.getByText('Not a link'))
    const link = screen.getByRole('link', { name: 'Northwind renewal' })
    link.addEventListener('click', stopBrowserNavigation)
    fireEvent.click(link)
    expect(screen.getByTestId('where')).toHaveTextContent('/pipeline')
  })

  it('starts listening once the list is drawn', () => {
    const { rerender } = renderList(false)
    expect(screen.getByText('Loading')).toBeInTheDocument()
    rerender(true)
    fireEvent.click(screen.getByText('Northwind renewal'))
    expect(screen.getByTestId('where')).toHaveTextContent('/deals/7')
  })
})
