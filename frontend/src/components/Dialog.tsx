import { X } from 'lucide-react'
import { Dialog as Radix } from 'radix-ui'
import type { ReactNode } from 'react'
import { cx } from '../lib/cx'
import { useText } from '../lib/language'
import { IconButton } from './Button'
import styles from './Dialog.module.css'
import { useReturnFocus } from './useReturnFocus'
import { followVisibleArea } from './visibleArea'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  size?: 'normal' | 'narrow'
}

/** A dialog on Radix: it keeps the focus inside, closes with Escape and gives the focus back
 * to where it was (A11Y-5). With the on-screen keyboard open, it keeps to the part of the screen above it. */
export function Dialog({ open, onOpenChange, title, description, children, size = 'normal' }: Props) {
  const t = useText()
  const focus = useReturnFocus()
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className={styles.overlay} />
        <Radix.Content
          ref={followVisibleArea}
          className={cx(styles.content, size === 'narrow' && styles.narrow)}
          {...focus}
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <div className={styles.head}>
            <Radix.Title className={styles.title}>{title}</Radix.Title>
          </div>
          {description ? <Radix.Description className={styles.description}>{description}</Radix.Description> : null}
          {children}
          {/* Last, so the focus starts on the dialog's first field. */}
          <Radix.Close asChild>
            <IconButton label={t('actions.close')} icon={<X size={18} aria-hidden="true" />} className={styles.close} />
          </Radix.Close>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}

export function DialogFooter({ children }: { children: ReactNode }) {
  return <div className={styles.footer}>{children}</div>
}
