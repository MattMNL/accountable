import { Tooltip } from 'radix-ui'
import { useCallback, useEffect, useMemo, useRef, useState, type FocusEvent, type PointerEvent, type RefObject } from 'react'
import buttonStyles from '../Button.module.css'
import { TOOLTIP_DELAY } from '../Providers'

type Tip = { text: string; left: number; top: number; width: number; height: number }

export type RowTipHandlers = {
  onPointerEnter: (event: PointerEvent<HTMLElement>) => void
  onPointerLeave: () => void
  onPointerDown: () => void
  onFocus: (event: FocusEvent<HTMLElement>) => void
  onBlur: () => void
}

/** The whole text of a cell too long for its two lines, or nothing when it all shows. */
function cutText(cell: HTMLElement): string | null {
  return cell.scrollHeight > cell.clientHeight ? cell.textContent : null
}

/** One Radix tooltip for all of a table's row buttons and cut-off text. A tooltip on every Edit and Delete
 * button would be most of the work of drawing a row, and rows are drawn on every search and
 * sort (PERF-1). A button with `data-tip` and these handlers says when it's pointed at or
 * focused, and the tooltip shows beside it: after a pause for a pointer, at once for the
 * keyboard, as Radix's own do. A cell's text with these handlers and no `data-tip` shows its
 * whole text, only when some of it is cut off. */
export function useRowTooltip(scrollRef: RefObject<HTMLElement | null>, active: boolean) {
  const [tip, setTip] = useState<Tip | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const pointer = useRef(false)

  const hide = useCallback(() => {
    window.clearTimeout(timer.current)
    setTip(null)
  }, [])

  const show = useCallback((target: HTMLElement, wait: boolean) => {
    window.clearTimeout(timer.current)
    const text = target.dataset.tip ?? cutText(target)
    if (!text) return
    const open = () => {
      const { left, top, width, height } = target.getBoundingClientRect()
      setTip({ text, left, top, width, height })
    }
    if (wait) timer.current = window.setTimeout(open, TOOLTIP_DELAY)
    else open()
  }, [])

  // A tooltip left behind by scrolling would point at the wrong row.
  useEffect(() => {
    const panel = scrollRef.current
    panel?.addEventListener('scroll', hide, { passive: true })
    return () => {
      panel?.removeEventListener('scroll', hide)
      window.clearTimeout(timer.current)
    }
  }, [scrollRef, hide, active])

  const handlers = useMemo<RowTipHandlers>(
    () => ({
      onPointerEnter: (event) => show(event.currentTarget, true),
      onPointerLeave: () => {
        pointer.current = false
        hide()
      },
      onPointerDown: () => {
        pointer.current = true
      },
      // Focus from a click shows nothing more; focus from the keyboard shows the tooltip.
      onFocus: (event) => {
        if (pointer.current) pointer.current = false
        else show(event.currentTarget, false)
      },
      onBlur: hide,
    }),
    [show, hide],
  )

  const tooltip = (
    <Tooltip.Root open={tip !== null} onOpenChange={(open) => (open ? undefined : hide())}>
      <Tooltip.Trigger asChild>
        <span
          aria-hidden="true"
          style={
            tip
              ? { position: 'fixed', left: tip.left, top: tip.top, width: tip.width, height: tip.height, pointerEvents: 'none' }
              : { display: 'none' }
          }
        />
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className={buttonStyles.tooltip} sideOffset={4}>
          {tip?.text}
          <Tooltip.Arrow className={buttonStyles.arrow} />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )

  return { handlers, tooltip }
}
