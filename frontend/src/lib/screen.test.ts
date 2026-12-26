import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { setWindowSize } from '../test/screen'
import { useIsLargeText, useIsUprightPhone, useScreen } from './screen'

function layoutAt(width: number, height: number) {
  setWindowSize(width, height)
  const { result, unmount } = renderHook(() => useScreen())
  unmount()
  return result.current
}

function isUprightAt(width: number, height: number) {
  setWindowSize(width, height)
  const { result, unmount } = renderHook(() => useIsUprightPhone())
  unmount()
  return result.current
}

describe('useScreen', () => {
  it.each([
    ['a small phone', 320, 568],
    ['a phone', 390, 844],
    ['a small phone, turned', 568, 320],
    ['a phone, turned', 844, 390],
    ['the largest phone, turned', 956, 440],
    ['an iPad mini held upright', 744, 1133],
    ['the widest phone window', 767.5, 1024],
    ['a computer zoomed to 400%', 320, 200],
  ])("gives %s the phone's layout", (_name, width, height) => {
    expect(layoutAt(width, height)).toBe('phone')
  })

  it.each([
    ['the narrowest tablet window', 768, 1024],
    ['a tablet', 820, 1180],
    ['a tablet, turned', 1180, 820],
    ['the lowest tablet window', 1024, 500],
    ['the widest tablet window', 1279.5, 800],
  ])("gives %s the tablet's layout", (_name, width, height) => {
    expect(layoutAt(width, height)).toBe('tablet')
  })

  it.each([
    ['the narrowest computer window', 1280, 800],
    ['a large tablet, turned', 1366, 1024],
    ['a wide, low window', 1440, 400],
  ])("gives %s the desktop's layout", (_name, width, height) => {
    expect(layoutAt(width, height)).toBe('desktop')
  })

  it('changes while the page is open, as the device is turned or the window resized', () => {
    const resize = setWindowSize(390, 844)
    const { result } = renderHook(() => useScreen())
    expect(result.current).toBe('phone')
    resize(844, 390)
    expect(result.current).toBe('phone')
    resize(1180, 820)
    expect(result.current).toBe('tablet')
    resize(1440, 900)
    expect(result.current).toBe('desktop')
  })

  it("gives the desktop's layout when the browser can't tell the size", () => {
    vi.stubGlobal('matchMedia', undefined)
    const { result } = renderHook(() => ({ layout: useScreen(), isUpright: useIsUprightPhone() }))
    expect(result.current).toEqual({ layout: 'desktop', isUpright: false })
    vi.unstubAllGlobals()
  })
})

describe('useIsUprightPhone', () => {
  it('is true for a phone held upright, and false once it is turned', () => {
    expect(isUprightAt(320, 568)).toBe(true)
    expect(isUprightAt(440, 956)).toBe(true)
    expect(isUprightAt(568, 320)).toBe(false)
    expect(isUprightAt(844, 390)).toBe(false)
    expect(isUprightAt(820, 1180)).toBe(false)
  })
})

describe('useIsLargeText', () => {
  it.each([
    ['a phone with its text at 200%', 195, 357, true],
    ['the smallest phone', 320, 568, false],
    ['a phone', 390, 844, false],
  ])('for %s', (_name, width, height, expected) => {
    setWindowSize(width, height)
    expect(renderHook(() => useIsLargeText()).result.current).toBe(expected)
  })
})
