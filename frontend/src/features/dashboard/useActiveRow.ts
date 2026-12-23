import { useState, type FocusEvent, type KeyboardEvent } from 'react'

/** Which row of a small chart has its tooltip: the one under the pointer, the one tapped, or, once
 * the chart has the focus, the one chosen with the arrow keys. The chart is one stop for Tab, as Recharts'
 * charts are. */
export function useActiveRow(count: number) {
  const [active, setActive] = useState<number | null>(null)
  const [focused, setFocused] = useState(false)
  const step = (to: (current: number) => number) => setActive((current) => Math.min(count - 1, Math.max(0, to(current ?? -1))))
  const chartProps = {
    tabIndex: 0,
    onFocus: (event: FocusEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget) return
      setFocused(true)
      setActive((current) => current ?? 0)
    },
    onBlur: () => {
      setFocused(false)
      setActive(null)
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const moves: Record<string, (current: number) => number> = {
        ArrowDown: (i) => i + 1,
        ArrowRight: (i) => i + 1,
        ArrowUp: (i) => i - 1,
        ArrowLeft: (i) => i - 1,
        Home: () => 0,
        End: () => count - 1,
      }
      const move = moves[event.key]
      if (move) {
        event.preventDefault()
        step(move)
      } else if (event.key === 'Escape') {
        setActive(null)
      }
    },
    onMouseLeave: () => {
      if (!focused) setActive(null)
    },
  }
  // Safari on an iPhone sends a tap's mouse events only to something that takes a click.
  const rowProps = (index: number) => ({ onMouseEnter: () => setActive(index), onClick: () => setActive(index) })
  return { active, chartProps, rowProps }
}
