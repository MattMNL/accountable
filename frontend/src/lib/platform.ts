/** Macs use ⌘ where other computers use Ctrl. */
export function isMac(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
}

/** Whether the app is served by this computer, as `npm run dev` does, rather than from the web. */
export function isOnThisComputer(hostname = window.location.hostname): boolean {
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
}
