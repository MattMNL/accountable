import { Check } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './Menu.module.css'

export const Menu = DropdownMenu.Root
export const MenuTrigger = DropdownMenu.Trigger

type ContentProps = {
  children: ReactNode
  label?: string
  /** Runs before the focus goes back to the menu's button. Prevent it to put the focus elsewhere. */
  onCloseAutoFocus?: (event: Event) => void
}

export function MenuContent({ children, label, onCloseAutoFocus }: ContentProps) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content className={styles.content} align="end" sideOffset={4} aria-label={label} onCloseAutoFocus={onCloseAutoFocus}>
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

type RadioGroupProps = { label: string; value: string; onValueChange: (value: string) => void; children: ReactNode }

/** A labelled set of choices, one of them ticked, such as the theme in the user menu (NAV-4). */
export function MenuRadioGroup({ label, value, onValueChange, children }: RadioGroupProps) {
  return (
    <DropdownMenu.RadioGroup aria-label={label} value={value} onValueChange={onValueChange}>
      <DropdownMenu.Label className={styles.label}>{label}</DropdownMenu.Label>
      {children}
    </DropdownMenu.RadioGroup>
  )
}

type RadioItemProps = { value: string; icon?: ReactNode; describedBy?: string; children: ReactNode }

export function MenuRadioItem({ value, icon, describedBy, children }: RadioItemProps) {
  return (
    <DropdownMenu.RadioItem className={styles.item} value={value} aria-describedby={describedBy}>
      {icon}
      <span className={styles.itemText}>{children}</span>
      <DropdownMenu.ItemIndicator className={styles.indicator}>
        <Check size={16} aria-hidden="true" />
      </DropdownMenu.ItemIndicator>
    </DropdownMenu.RadioItem>
  )
}
