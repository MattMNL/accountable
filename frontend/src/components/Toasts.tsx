import { CircleAlert, CircleCheck, X } from 'lucide-react'
import { Toast } from 'radix-ui'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cx } from '../lib/cx'
import { useText } from '../lib/language'
import { useClearOfFocus } from '../lib/useClearOfFocus'
import styles from './Toasts.module.css'

type Tone = 'success' | 'error'
type Item = { id: number; message: string; tone: Tone }
type Show = (message: string, tone?: Tone) => void

const ToastContext = createContext<Show>(() => {})

/** How many messages show at once. */
const MOST = 3

let nextId = 1

/** The messages with a new one added. The oldest saved messages make room for it, but never an
 * error, which stays until it's closed. The same error again takes the earlier one's place. */
function withMessage(current: Item[], added: Item): Item[] {
  const isRepeat = (item: Item) => added.tone === 'error' && item.tone === 'error' && item.message === added.message
  const kept = current.filter((item) => !isRepeat(item))
  const surplus = Math.max(0, kept.length + 1 - MOST)
  const dropped = kept.filter((item) => item.tone === 'success').slice(0, surplus)
  return [...kept.filter((item) => !dropped.includes(item)), added]
}

/** Short messages in the corner, or just above the tab bar on a phone, such as "Contact added",
 * which screen readers also hear. A saved message goes by itself; an error stays until it's
 * closed, so nobody has to read it in time. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useText()
  const [items, setItems] = useState<Item[]>([])
  const show = useCallback<Show>((message, tone = 'success') => {
    setItems((current) => withMessage(current, { id: nextId++, message, tone }))
  }, [])
  const remove = useCallback((id: number) => setItems((current) => current.filter((item) => item.id !== id)), [])
  const value = useMemo(() => show, [show])
  // A closed message is removed once it has faded out, unless the page has gone by then.
  const removals = useRef(new Set<number>())
  useEffect(() => {
    const timers = removals.current
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [])
  const viewportRef = useRef<HTMLOListElement>(null)
  const side = useClearOfFocus(viewportRef, items.length)

  // The newest is last, and in view when there are more than fit.
  useEffect(() => {
    const viewport = viewportRef.current
    if (viewport) viewport.scrollTop = viewport.scrollHeight
  }, [items])

  return (
    <ToastContext value={value}>
      <Toast.Provider swipeDirection="right" duration={5000} label={t('messages.title')}>
        {children}
        {items.map((item) => (
          <Toast.Root
            key={item.id}
            className={cx(styles.toast, styles[item.tone])}
            data-tone={item.tone}
            // Radix turns off the pointer for what's under a dialog, but a message is over it.
            style={{ pointerEvents: 'auto' }}
            type={item.tone === 'error' ? 'foreground' : 'background'}
            duration={item.tone === 'error' ? Infinity : 5000}
            onOpenChange={(open) => {
              if (!open) removals.current.add(window.setTimeout(() => remove(item.id), 200))
            }}
          >
            {item.tone === 'error' ? (
              <CircleAlert size={18} aria-hidden="true" className={styles.mark} />
            ) : (
              <CircleCheck size={18} aria-hidden="true" className={styles.mark} />
            )}
            <Toast.Title className={styles.title}>{item.message}</Toast.Title>
            <Toast.Close className={styles.close} aria-label={t('messages.dismiss')}>
              <X size={16} aria-hidden="true" />
            </Toast.Close>
          </Toast.Root>
        ))}
        <Toast.Viewport ref={viewportRef} label={t('messages.region')} className={styles.viewport} data-side={side} />
      </Toast.Provider>
    </ToastContext>
  )
}

export function useToast(): Show {
  return useContext(ToastContext)
}
