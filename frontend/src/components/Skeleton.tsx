import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { useText } from '../lib/language'
import { useScreen } from '../lib/screen'
import styles from './Skeleton.module.css'

/** True once `ms` have passed, so quick loads never flash a skeleton. */
export function useDelay(ms = 300): boolean {
  const [passed, setPassed] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setPassed(true), ms)
    return () => window.clearTimeout(timer)
  }, [ms])
  return passed
}

/** Grey shapes the size of the content, shown only if loading takes more than 300 ms. */
export function Loading({ label, children }: { label?: string; children: ReactNode }) {
  const t = useText()
  const show = useDelay(300)
  if (!show) return null
  return (
    <div role="status" aria-label={label ?? t('loading.anything')}>
      {children}
    </div>
  )
}

export function SkeletonBlock({
  width = '100%',
  height = 16,
  radius,
}: {
  width?: CSSProperties['width']
  height?: number
  radius?: number
}) {
  return <span className={styles.block} style={{ width, height, borderRadius: radius }} />
}

export function SkeletonLines({ lines = 3, label }: { lines?: number; label?: string }) {
  return (
    <Loading label={label}>
      <span className={styles.lines}>
        {Array.from({ length: lines }, (_, i) => (
          <SkeletonBlock key={i} width={i === lines - 1 ? '60%' : '100%'} height={14} />
        ))}
      </span>
    </Loading>
  )
}

/** A table's rows while they load, or its cards on a phone and a tablet (TBL-7). */
export function SkeletonRows({ rows = 8, columns = 5, label }: { rows?: number; columns?: number; label?: string }) {
  const isTable = useScreen() === 'desktop'
  if (!isTable) {
    return (
      <Loading label={label}>
        <div className={styles.cards}>
          {Array.from({ length: rows }, (_, index) => (
            <SkeletonBlock key={index} height={240} radius={12} />
          ))}
        </div>
      </Loading>
    )
  }
  return (
    <Loading label={label}>
      <div className={styles.rows}>
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className={styles.row}>
            {Array.from({ length: columns }, (_, c) => (
              <SkeletonBlock key={c} width={c === 0 ? '24%' : `${12 + ((r + c) % 3) * 3}%`} height={12} />
            ))}
          </div>
        ))}
      </div>
    </Loading>
  )
}
