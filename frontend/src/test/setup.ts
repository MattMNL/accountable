import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'

// Pure logic tests run in Node, without a page; component tests run in jsdom.
if (typeof window !== 'undefined') {
  const { cleanup } = await import('@testing-library/react')
  afterEach(() => {
    cleanup()
  })

  // jsdom lacks these browser APIs, which Radix, cmdk and the virtual table use.
  class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver
  Element.prototype.scrollIntoView ??= function scrollIntoView() {}
  window.scrollTo = () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
  // jsdom's window is always 1024 × 768 px, which would get the tablet's layout. No media query
  // matches here, so each test starts on a computer, in light mode. test/screen.ts gives it
  // another size.
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
}
