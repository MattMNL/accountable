import { beforeEach, vi } from 'vitest'

/** jsdom lays nothing out, so every element is 0 px tall and a virtual table would draw no
 * rows. This gives elements a height, as a browser would. */
export function giveElementsHeight(height = 600): void {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(height)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000)
  })
}
