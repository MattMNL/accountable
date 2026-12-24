import { Tooltip } from 'radix-ui'
import { useId, useRef, useState, type ReactNode } from 'react'
import { cx } from '../lib/cx'
import { formatFullMoment } from '../lib/dates'
import { useText } from '../lib/language'
import buttonStyles from './Button.module.css'
import styles from './FullDateTip.module.css'

type Props = {
  /** A time as the API sends it, such as "2026-12-15T15:30:00Z". */
  value: string
  /** The short form that's on the page, such as "2 hours ago". */
  children: ReactNode
  className?: string
}

/** A time in short that opens the full date and time by hover, tap or keyboard focus, and closes
 * with Escape or a tap elsewhere (A11Y-7). The full date is always the button's description, so a
 * screen reader has it without opening anything. */
export function FullDateTip({ value, children, className }: Props) {
  useText()
  const [isOpen, setIsOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const fullDateId = useId()
  const fullDate = formatFullMoment(value)
  return (
    <Tooltip.Root open={isOpen} onOpenChange={setIsOpen}>
      <Tooltip.Trigger
        ref={triggerRef}
        className={cx(styles.date, className)}
        aria-describedby={fullDateId}
        // Radix's tooltip closes on a press and on a click. Here a click, or a tap, opens it.
        onPointerDown={(event) => event.preventDefault()}
        onClick={(event) => {
          event.preventDefault()
          setIsOpen(true)
        }}
      >
        <time dateTime={value}>{children}</time>
      </Tooltip.Trigger>
      <span id={fullDateId} hidden>
        {fullDate}
      </span>
      <Tooltip.Portal>
        <Tooltip.Content
          className={buttonStyles.tooltip}
          sideOffset={4}
          collisionPadding={8}
          onPointerDownOutside={(event) => {
            if (event.target instanceof Node && triggerRef.current?.contains(event.target)) event.preventDefault()
          }}
        >
          {fullDate}
          <Tooltip.Arrow className={buttonStyles.arrow} />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
