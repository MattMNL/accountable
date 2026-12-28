import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { followVisibleArea, useIsKeyboardOpen } from './visibleArea'

/** The page's width. */
const WIDTH = 402

/** The part of the window that can be seen, as a browser reports it. jsdom has none. */
class Area extends EventTarget {
  width = WIDTH
  height = 714
  offsetTop = 0
  scale = 1
  change(to: Partial<Pick<Area, 'width' | 'height' | 'offsetTop' | 'scale'>>, event = 'resize') {
    Object.assign(this, to)
    this.dispatchEvent(new Event(event))
  }
}

/** Closes the test's dialog, so that it doesn't listen along with the next one's. */
let closeDialog: (() => void) | undefined

function openDialog() {
  const area = new Area()
  vi.stubGlobal('visualViewport', area)
  const pageWidth = vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(WIDTH)
  const dialog = document.createElement('div')
  const field = document.createElement('input')
  dialog.append(field)
  document.body.append(dialog)
  const scrolled = vi.fn()
  field.scrollIntoView = scrolled
  const close = followVisibleArea(dialog)
  closeDialog = close
  const place = () => [dialog.style.getPropertyValue('--visible-top'), dialog.style.getPropertyValue('--visible-height')]
  return { area, dialog, field, scrolled, close, place, pageWidth }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  closeDialog?.()
  closeDialog = undefined
  document.body.replaceChildren()
})

describe('followVisibleArea', () => {
  it('keeps to the part that can be seen as the keyboard opens, moves it and closes', () => {
    const { area, place } = openDialog()
    expect(place()).toEqual(['0px', '714px'])
    area.change({ height: 384 })
    expect(place()).toEqual(['0px', '384px'])
    area.change({ offsetTop: 60 }, 'scroll')
    expect(place()).toEqual(['60px', '384px'])
    area.change({ height: 714, offsetTop: 0 })
    expect(place()).toEqual(['0px', '714px'])
  })

  it('keeps the field that has the focus in view, and scrolls nothing without one', () => {
    const { area, field, scrolled } = openDialog()
    area.change({ height: 384 })
    expect(scrolled).not.toHaveBeenCalled()
    field.focus()
    scrolled.mockClear()
    area.change({ height: 380 })
    expect(scrolled).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' })
  })

  it('brings a field into view when it takes the focus while the keyboard stays open, and a button never', () => {
    const { area, dialog, field, scrolled } = openDialog()
    const button = document.createElement('button')
    button.scrollIntoView = scrolled
    dialog.append(button)
    area.change({ height: 384 })
    button.focus()
    expect(scrolled).not.toHaveBeenCalled()
    field.focus()
    expect(scrolled).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' })
  })

  it('leaves a swipe through the form alone', () => {
    const { area, field, scrolled, place } = openDialog()
    field.focus()
    scrolled.mockClear()
    area.change({ offsetTop: 40 }, 'scroll')
    expect(place()).toEqual(['40px', '714px'])
    expect(scrolled).not.toHaveBeenCalled()
  })

  it('leaves room for the field alone when hardly anything can be seen, even less than nothing', () => {
    const { area, dialog, field, scrolled, place } = openDialog()
    expect(dialog).not.toHaveAttribute('data-low')
    field.focus()
    area.change({ height: -32 })
    expect(place()).toEqual(['0px', '64px'])
    expect(dialog).toHaveAttribute('data-low')
    expect(scrolled).toHaveBeenLastCalledWith({ block: 'start' })
    area.change({ height: 292 })
    expect(dialog).not.toHaveAttribute('data-low')
  })

  it('stays as it is while the page is zoomed in', () => {
    const { area, field, scrolled, place } = openDialog()
    area.change({ scale: 2, width: 201, height: 357, offsetTop: 100 })
    field.focus()
    expect(place()).toEqual(['0px', '714px'])
    expect(scrolled).not.toHaveBeenCalled()
  })

  it("follows a page with Safari's text at 200%, whose scale is 2 without pinching", () => {
    const { area, place, pageWidth } = openDialog()
    pageWidth.mockReturnValue(201)
    area.change({ scale: 2, width: 201, height: 192 })
    expect(place()).toEqual(['0px', '192px'])
  })

  it('puts the page back where it was when Safari scrolls it for a low field, but not after going to another page', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { close } = openDialog()
    vi.stubGlobal('scrollY', 199)
    window.dispatchEvent(new Event('scroll'))
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0)
    window.history.pushState(null, '', '/deals/12')
    window.dispatchEvent(new Event('scroll'))
    close?.()
    expect(scrollTo).toHaveBeenCalledOnce()
    window.history.pushState(null, '', '/')
  })

  it('leaves the page alone while it is zoomed in, and puts it back when the dialog closes', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const { area, close } = openDialog()
    vi.stubGlobal('scrollY', 80)
    area.change({ scale: 2, width: 201, height: 357 })
    window.dispatchEvent(new Event('scroll'))
    expect(scrollTo).not.toHaveBeenCalled()
    close?.()
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0)
  })

  it("goes back to the CSS's sizes when the phone is turned while the page is zoomed in, and follows again once it's zoomed out", () => {
    const { area, dialog, place, pageWidth } = openDialog()
    area.change({ height: 100 })
    expect(dialog).toHaveAttribute('data-low')
    pageWidth.mockReturnValue(844)
    area.change({ scale: 2, width: 422, height: 195 })
    expect(place()).toEqual(['', ''])
    expect(dialog).not.toHaveAttribute('data-low')
    area.change({ scale: 1, width: 844, height: 390 })
    expect(place()).toEqual(['0px', '390px'])
  })

  it('stops when the dialog closes', () => {
    const { area, field, scrolled, close, place } = openDialog()
    close?.()
    area.change({ height: 384 })
    area.change({ offsetTop: 60 }, 'scroll')
    field.focus()
    expect(place()).toEqual(['0px', '714px'])
    expect(scrolled).not.toHaveBeenCalled()
  })

  it("does nothing in a browser that doesn't say what can be seen", () => {
    vi.stubGlobal('visualViewport', null)
    const dialog = document.createElement('div')
    expect(followVisibleArea(dialog)).toBeUndefined()
    expect(dialog).not.toHaveAttribute('style')
  })
})

describe('useIsKeyboardOpen', () => {
  /** A phone's window of this size, and what `useIsKeyboardOpen` says about it. */
  function openPage(width: number, height: number) {
    const area = new Area()
    Object.assign(area, { width, height })
    vi.stubGlobal('visualViewport', area)
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(width)
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(height)
    const { result, unmount } = renderHook(useIsKeyboardOpen)
    const change = (to: Parameters<Area['change']>[0]) => act(() => area.change(to))
    return { area, change, isOpen: () => result.current, unmount }
  }

  it.each([
    ['upright', { width: 402, height: 714 }, 384],
    ['turned', { width: 750, height: 340 }, 70],
    ["with Safari's text at 200%", { width: 201, height: 357 }, 192],
  ])('says so while the keyboard is open on a phone %s', (_name, { width, height }, above) => {
    const { change, isOpen } = openPage(width, height)
    expect(isOpen()).toBe(false)
    change({ height: above })
    expect(isOpen()).toBe(true)
    change({ height })
    expect(isOpen()).toBe(false)
  })

  it("doesn't take Safari's own bars or zooming in by pinching for the keyboard", () => {
    const { change, isOpen } = openPage(402, 714)
    change({ height: 640 })
    expect(isOpen()).toBe(false)
    change({ scale: 2, width: 201, height: 357 })
    expect(isOpen()).toBe(false)
    change({ height: 192 })
    expect(isOpen()).toBe(true)
  })

  it('stops listening when its part of the page goes away', () => {
    const { area, unmount } = openPage(402, 714)
    const removed = vi.spyOn(area, 'removeEventListener')
    unmount()
    expect(removed).toHaveBeenCalledWith('resize', expect.any(Function))
  })

  it("says no in a browser that doesn't say what can be seen", () => {
    vi.stubGlobal('visualViewport', null)
    expect(renderHook(useIsKeyboardOpen).result.current).toBe(false)
  })
})
