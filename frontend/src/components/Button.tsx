import { Tooltip } from 'radix-ui'
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import { cx } from '../lib/cx'
import styles from './Button.module.css'

type Variant = 'primary' | 'secondary' | 'subtle' | 'danger' | 'secondaryDanger' | 'quiet'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: 'medium' | 'small'
  icon?: ReactNode
  ref?: Ref<HTMLButtonElement>
}

export function Button({ variant = 'secondary', size = 'medium', icon, className, children, type = 'button', ref, ...rest }: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(styles.button, styles[variant], size === 'small' && styles.small, className)}
      {...rest}
    >
      {icon}
      {children}
    </button>
  )
}

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  /** The name a screen reader hears, such as "Edit Halcyon Bank". */
  label: string
  /** The tooltip, such as "Edit". The label when left out. */
  tooltip?: string
  icon: ReactNode
  tone?: 'default' | 'danger'
  ref?: Ref<HTMLButtonElement>
}

/** A button that shows only an icon, with a name for screen readers and a tooltip. */
export function IconButton({ label, tooltip, icon, tone = 'default', className, type = 'button', ref, ...rest }: IconButtonProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          ref={ref}
          type={type}
          aria-label={label}
          className={cx(styles.icon, tone === 'danger' && styles.dangerIcon, className)}
          {...rest}
        >
          {icon}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className={styles.tooltip} sideOffset={4}>
          {tooltip ?? label}
          <Tooltip.Arrow className={styles.arrow} />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
