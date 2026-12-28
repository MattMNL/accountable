import { Check } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { createContext, useContext, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from '../lib/cx'
import { useIsLargeText } from '../lib/screen'
import styles from './Menu.module.css'

type OpenState = { isOpen: boolean; setOpen: (open: boolean) => void }

const OpenContext = createContext<OpenState>({ isOpen: false, setOpen: () => {} })

type MenuProps = {
  children: ReactNode
  modal?: boolean
  /** Left out, the menu keeps its own state. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

/** A menu that opens from a button: a MenuTrigger, then the MenuContent. */
export function Menu({ children, modal, open, onOpenChange }: MenuProps) {
  const [ownOpen, setOwnOpen] = useState(false)
  const isOpen = open ?? ownOpen
  const state = useMemo<OpenState>(
    () => ({
      isOpen,
      setOpen: (next) => {
        setOwnOpen(next)
        onOpenChange?.(next)
      },
    }),
    [isOpen, onOpenChange],
  )
  return (
    <OpenContext value={state}>
      <DropdownMenu.Root modal={modal} open={isOpen} onOpenChange={state.setOpen}>
        {children}
      </DropdownMenu.Root>
    </OpenContext>
  )
}

/** Whether a press came from a finger or a pen, which also scroll, rather than from a mouse. */
export function isTouch(event: { pointerType: string }): boolean {
  return event.pointerType === 'touch' || event.pointerType === 'pen'
}

/** The button that opens the menu. A mouse opens it as it's pressed, as Radix does. A finger opens
 * it as it lifts, so a swipe that starts on the button scrolls, and sliding off it cancels the
 * press (A11Y-7). */
export function MenuTrigger({ onPointerDown, onClick, ...props }: ComponentProps<typeof DropdownMenu.Trigger>) {
  const { isOpen, setOpen } = useContext(OpenContext)
  const openedByPress = useRef(false)
  return (
    <DropdownMenu.Trigger
      {...props}
      onPointerDown={(event) => {
        onPointerDown?.(event)
        openedByPress.current = !isTouch(event)
        // Radix opens the menu on any press that isn't prevented.
        if (!openedByPress.current) event.preventDefault()
      }}
      onClick={(event) => {
        onClick?.(event)
        if (!openedByPress.current) setOpen(!isOpen)
        openedByPress.current = false
      }}
    />
  )
}

type ContentProps = {
  children: ReactNode
  label?: string
  /** Beside its button, a long menu can use the window's whole height. Under it, it can't. With large text there's no
   * room beside it, so there it's always under it. */
  side?: 'bottom' | 'left'
  /** Runs before the focus goes back to the menu's button. Prevent it to put the focus elsewhere. */
  onCloseAutoFocus?: (event: Event) => void
}

export function MenuContent({ children, label, side = 'bottom', onCloseAutoFocus }: ContentProps) {
  const isBeside = !useIsLargeText() && side === 'left'
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        className={styles.content}
        side={isBeside ? 'left' : 'bottom'}
        align={isBeside ? 'start' : 'end'}
        sideOffset={4}
        collisionPadding={8}
        aria-label={label}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  )
}

type ItemProps = { children: ReactNode; icon?: ReactNode; danger?: boolean; disabled?: boolean; onSelect: () => void }

export function MenuItem({ children, icon, danger = false, disabled, onSelect }: ItemProps) {
  return (
    <DropdownMenu.Item className={cx(styles.item, danger && styles.danger)} disabled={disabled} onSelect={onSelect}>
      {icon}
      {children}
    </DropdownMenu.Item>
  )
}

/** An item that goes to a page: a link, so it can also be opened in a new tab. */
export function MenuLink({ children, icon, to }: { children: ReactNode; icon?: ReactNode; to: string }) {
  return (
    <DropdownMenu.Item asChild className={styles.item}>
      <Link to={to}>
        {icon}
        {children}
      </Link>
    </DropdownMenu.Item>
  )
}

export function MenuGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu.Group aria-label={label}>
      <DropdownMenu.Label className={styles.label}>{label}</DropdownMenu.Label>
      {children}
    </DropdownMenu.Group>
  )
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className={styles.separator} />
}

type RadioGroupProps = {
  label: string
  /** Shown before the label. */
  icon?: ReactNode
  value: string
  onValueChange: (value: string) => void
  children: ReactNode
}

/** A labelled set of choices, one of them ticked, such as the theme in the user menu (NAV-4). */
export function MenuRadioGroup({ label, icon, value, onValueChange, children }: RadioGroupProps) {
  return (
    <DropdownMenu.RadioGroup aria-label={label} value={value} onValueChange={onValueChange}>
      <DropdownMenu.Label className={styles.label}>
        {icon}
        {label}
      </DropdownMenu.Label>
      {children}
    </DropdownMenu.RadioGroup>
  )
}

type RadioItemProps = {
  value: string
  icon?: ReactNode
  describedBy?: string
  /** The language the item's name is in, when it isn't the page's. */
  lang?: string
  children: ReactNode
}

export function MenuRadioItem({ value, icon, describedBy, lang, children }: RadioItemProps) {
  return (
    <DropdownMenu.RadioItem className={styles.item} value={value} aria-describedby={describedBy}>
      {icon}
      <span className={styles.itemText} lang={lang}>
        {children}
      </span>
      <DropdownMenu.ItemIndicator className={styles.indicator}>
        <Check size={16} aria-hidden="true" />
      </DropdownMenu.ItemIndicator>
    </DropdownMenu.RadioItem>
  )
}
