import { AlertDialog } from 'radix-ui'
import { useState } from 'react'
import { errorProblem } from '../api/client'
import { useText } from '../lib/language'
import { problemText } from '../lib/problems'
import { Button } from './Button'
import styles from './Dialog.module.css'
import { SkeletonLines } from './Skeleton'
import { useReturnFocus } from './useReturnFocus'

/** The words of a delete dialog. Each area has its own, from what its records take with them. */
export type DeleteQuestion = {
  title: string
  /** The lines of the body; the last is always "You can't undo this." Null while the counts load. */
  body: string[] | null
  confirm: string
  /** "Organization deleted", for the message afterwards. */
  done: string
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  question: DeleteQuestion
  /** Deletes the record. The dialog stays open, with the reason, if this fails. */
  onConfirm: () => Promise<unknown>
}

/** Asks before deleting (DEL-1). Cancel has the focus first, so Enter never deletes by accident. */
export function ConfirmDelete({ open, onOpenChange, question, onConfirm }: Props) {
  const t = useText()
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const focus = useReturnFocus()

  function change(next: boolean) {
    if (pending) return
    if (!next) setProblem(null)
    onOpenChange(next)
  }

  async function confirm() {
    setPending(true)
    setProblem(null)
    try {
      await onConfirm()
      setPending(false)
      onOpenChange(false)
    } catch (error) {
      setPending(false)
      setProblem(errorProblem(error))
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={change}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={styles.overlay} />
        <AlertDialog.Content className={`${styles.content} ${styles.narrow}`} {...focus}>
          <div className={styles.head}>
            <AlertDialog.Title className={styles.title}>{question.title}</AlertDialog.Title>
          </div>
          <AlertDialog.Description asChild>
            <div className={styles.body}>
              {question.body ? (
                question.body.map((line) => <p key={line}>{line}</p>)
              ) : (
                <SkeletonLines lines={2} label={t('loading.impact')} />
              )}
            </div>
          </AlertDialog.Description>
          {problem ? (
            <p role="alert" className={styles.problem}>
              {t('delete.failed', { problem: problemText(problem) })}
            </p>
          ) : null}
          <div className={styles.footer}>
            <AlertDialog.Cancel asChild>
              <Button variant="subtle">{t('actions.cancel')}</Button>
            </AlertDialog.Cancel>
            <Button variant="danger" onClick={confirm} disabled={pending || !question.body} aria-busy={pending || undefined}>
              {question.confirm}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
