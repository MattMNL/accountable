import { act, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useClearOfFocus } from './useClearOfFocus'

// jsdom lays nothing out, so each control's place in the 800 px window is given here.
const WINDOW = 800
const PLACES: Record<string, [top: number, height: number]> = { First: [20, 40], Middle: [380, 40], Last: [730, 40], Dismiss: [720, 40] }

function Page({ count }: { count: number }) {
  const ref = useRef<HTMLOListElement>(null)
  const side = useClearOfFocus(ref, count)
  return (
    <>
      <button type="button">First</button>
      <button type="button">Middle</button>
      <button type="button">Last</button>
      <ol ref={ref} aria-label="Messages" data-side={side}>
        {Array.from({ length: count }, (_, index) => (
          <li key={index}>
            <button type="button">Dismiss</button>
          </li>
        ))}
      </ol>
    </>
  )
}

/** The list is 60 px high, 10 px from the side it's on. It has room for one message, the newest,
 * and any others are scrolled out of view above that one. */
function placeOf(element: Element): DOMRect {
  const list = element.closest('ol')
  if (list && element.tagName !== 'BUTTON') {
    const top = list.dataset.side === 'top' ? 10 : WINDOW - 70
    const below = element === list ? 0 : list.children.length - 1 - [...list.children].indexOf(element)
    return new DOMRect(0, top - below * 60, 300, 60)
  }
  const [top, height] = PLACES[element.textContent ?? ''] ?? [0, 0]
  return new DOMRect(0, top, 300, height)
}

function side() {
  return screen.getByRole('list', { name: 'Messages' }).dataset.side
}

const nextFrame = () => act(() => new Promise<void>((done) => requestAnimationFrame(() => done())))

async function focusOn(name: string) {
  act(() => screen.getByRole('button', { name }).focus())
  await nextFrame()
}

describe('useClearOfFocus', () => {
  beforeEach(() => {
    vi.stubGlobal('innerHeight', WINDOW)
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return placeOf(this)
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('moves the messages to the other side when they would cover the control that has the focus', async () => {
    render(<Page count={1} />)
    await focusOn('Middle')
    expect(side()).toBe('bottom')
    await focusOn('Last')
    expect(side()).toBe('top')
    // Clear of them there, so they stay until a control under them takes the focus.
    await focusOn('Middle')
    expect(side()).toBe('top')
    await focusOn('First')
    expect(side()).toBe('bottom')
  })

  it('makes way for a control that had the focus before the message came, or before the window changed', async () => {
    const { rerender } = render(<Page count={0} />)
    await focusOn('Last')
    expect(side()).toBe('bottom')
    rerender(<Page count={1} />)
    await nextFrame()
    expect(side()).toBe('top')
    PLACES.Last = [15, 40]
    fireEvent(window, new Event('resize'))
    await nextFrame()
    expect(side()).toBe('bottom')
    PLACES.Last = [730, 40]
  })

  it('counts only the messages in view, not those scrolled out of it', async () => {
    render(<Page count={7} />)
    await focusOn('Middle')
    expect(side()).toBe('bottom')
    await focusOn('Last')
    expect(side()).toBe('top')
  })

  it("stays where it is for the messages' own buttons, and starts at the bottom again once they're gone", async () => {
    const { rerender } = render(<Page count={1} />)
    await focusOn('Dismiss')
    expect(side()).toBe('bottom')
    await focusOn('Last')
    expect(side()).toBe('top')
    rerender(<Page count={0} />)
    await nextFrame()
    expect(side()).toBe('bottom')
  })
})
