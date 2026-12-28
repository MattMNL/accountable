import { CircleAlert } from 'lucide-react'
import {
  useEffect,
  useId,
  useRef,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { cx } from '../lib/cx'
import { useText } from '../lib/language'
import styles from './Field.module.css'

export type ControlProps = {
  id: string
  'aria-invalid': boolean | undefined
  'aria-describedby': string | undefined
  'aria-required': boolean | undefined
  autoComplete?: 'off'
}

type FieldProps = {
  label: string
  required?: boolean
  hint?: ReactNode
  error?: ReactNode
  /** For what isn't about a person, such as a deal's name or the company's address. Safari offers to fill in a contact in
   * any field called "Name", even one that says `autoComplete="off"`, unless its id has the word "search" in it. */
  autoFill?: 'off'
  /** Renders the control, given its id and the attributes that tie it to the label and error. */
  children: (control: ControlProps) => ReactNode
  className?: string
}

/** A label that's always visible, "Required" where it applies, and the error under the field. */
export function Field({ label, required, hint, error, autoFill, children, className }: FieldProps) {
  const t = useText()
  const ownId = useId()
  const id = autoFill === 'off' ? `${ownId}-search` : ownId
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined
  const fieldRef = useRef<HTMLDivElement>(null)
  const errorRef = useRef<HTMLParagraphElement>(null)
  const hasError = Boolean(error)
  // The error appears after the focus has gone to its field, so a dialog's buttons could still be over it. The whole field
  // comes into view, because Safari on an iPhone may not have scrolled to it yet, and the error alone would leave the rest
  // above the screen. Where there's no room for all of it, as on a turned phone, the error comes first.
  useEffect(() => {
    if (!hasError || document.activeElement?.id !== id) return
    fieldRef.current?.scrollIntoView({ block: 'nearest' })
    errorRef.current?.scrollIntoView({ block: 'nearest' })
  }, [hasError, id])
  return (
    <div ref={fieldRef} className={cx(styles.field, className)}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {required ? <span className={styles.required}>{t('form.required')}</span> : null}
      </label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
        'aria-required': required || undefined,
        ...(autoFill ? { autoComplete: autoFill } : {}),
      })}
      {hint ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p ref={errorRef} id={errorId} className={styles.error}>
          <CircleAlert size={14} aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  )
}

export function Input({ className, ref, ...rest }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input ref={ref} className={cx(styles.control, className)} {...rest} />
}

export function Textarea({ className, ref, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }) {
  return <textarea ref={ref} className={cx(styles.control, className)} {...rest} />
}

export function Select({ className, ref, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { ref?: Ref<HTMLSelectElement> }) {
  return <select ref={ref} className={cx(styles.control, className)} {...rest} />
}
