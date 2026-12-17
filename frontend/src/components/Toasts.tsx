import { CircleAlert, CircleCheck, X } from 'lucide-react'
import { Toast } from 'radix-ui'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { cx } from '../lib/cx'
import styles from './Toasts.module.css'

type Tone = 'success' | 'error'
type Item = { id: number; message: string; tone: Tone }
type Show = (message: string, tone?: Tone) => void

const ToastContext = createContext<Show>(() => {})

let nextId = 1

/** Short messages in the corner, such as "Contact added", which screen readers also hear. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const show = useCallback<Show>((message, tone = 'success') => {
    setItems((current) => [...current.slice(-2), { id: nextId++, message, tone }])
  }, [])
  const remove = useCallback((id: number) => setItems((current) => current.filter((item) => item.id !== id)), [])
  const value = useMemo(() => show, [show])

  return (
    <ToastContext value={value}>
      <Toast.Provider swipeDirection="right" duration={5000} label="Messages">
        {children}
        {items.map((item) => (
          <Toast.Root
            key={item.id}
            className={cx(styles.toast, styles[item.tone])}
            data-tone={item.tone}
            type={item.tone === 'error' ? 'foreground' : 'background'}
            duration={item.tone === 'error' ? 8000 : 5000}
            onOpenChange={(open) => {
              if (!open) window.setTimeout(() => remove(item.id), 200)
            }}
          >
            {item.tone === 'error' ? (
              <CircleAlert size={18} aria-hidden="true" className={styles.mark} />
            ) : (
              <CircleCheck size={18} aria-hidden="true" className={styles.mark} />
            )}
            <Toast.Title className={styles.title}>{item.message}</Toast.Title>
            <Toast.Close className={styles.close} aria-label="Dismiss">
              <X size={16} aria-hidden="true" />
            </Toast.Close>
          </Toast.Root>
        ))}
        <Toast.Viewport className={styles.viewport} />
      </Toast.Provider>
    </ToastContext>
  )
}

export function useToast(): Show {
  return useContext(ToastContext)
}
