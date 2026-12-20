import { afterEach, describe, expect, it, vi } from 'vitest'
import { isMac } from './platform'

describe('isMac', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('is true on a Mac, an iPhone and an iPad', () => {
    for (const platform of ['MacIntel', 'iPhone', 'iPad']) {
      vi.stubGlobal('navigator', { platform, userAgent: '' })
      expect(isMac()).toBe(true)
    }
  })

  it('is false on Windows and Linux, and reads the user agent when the platform is empty', () => {
    vi.stubGlobal('navigator', { platform: 'Win32', userAgent: '' })
    expect(isMac()).toBe(false)
    vi.stubGlobal('navigator', { platform: '', userAgent: 'Mozilla/5.0 (X11; Linux x86_64)' })
    expect(isMac()).toBe(false)
    vi.stubGlobal('navigator', { platform: '', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)' })
    expect(isMac()).toBe(true)
  })

  it('is false where there is no browser', () => {
    vi.stubGlobal('navigator', undefined)
    expect(isMac()).toBe(false)
  })
})
