import { zodResolver } from '@hookform/resolvers/zod'
import { useState, type KeyboardEvent, type MouseEvent } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '../../components/Button'
import buttonStyles from '../../components/Button.module.css'
import form from '../../components/Form.module.css'
import layout from '../../components/Layout.module.css'
import { useToast } from '../../components/Toasts'
import { cx } from '../../lib/cx'
import { useText } from '../../lib/language'
import { isMac } from '../../lib/platform'
import { problemText } from '../../lib/problems'
import { showServerErrors } from '../../lib/serverErrors'
import { ActivityFields } from './ActivityFields'
import styles from './Activity.module.css'
import { useLogActivity, type LogOn } from './api'
import { ACTIVITY_FIELDS, activitySchema, newActivityDefaults, type ActivityInput, type ActivityValues } from './schema'

const FORM_ID = 'log-activity'

/** Goes to the form in place of the page's entry in the browser's history, not with one of its
 * own, so that one press on Back still leaves the record (NAV-3). */
function goToForm(event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  window.location.replace(`#${FORM_ID}`)
}

/** Goes to the "Log activity" form, for the top of a contact's or deal's page on a phone, where
 * the form is below the other panels. */
export function LogActivityLink() {
  const t = useText()
  return (
    <a href={`#${FORM_ID}`} onClick={goToForm} className={cx(buttonStyles.button, buttonStyles.secondary, layout.logLink)}>
      {t('actions.logActivity')}
    </a>
  )
}

/** The "Log activity" form at the top of a contact's or deal's timeline. Ctrl+Enter saves. */
export function LogActivityForm({ logOn }: { logOn: LogOn }) {
  const t = useText()
  const values = useForm<ActivityInput, unknown, ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: newActivityDefaults(),
  })
  const log = useLogActivity()
  const toast = useToast()
  const [problem, setProblem] = useState<string | null>(null)
  // React Hook Form keeps only the form state that a render reads, so read it here.
  const { dirtyFields } = values.formState

  const submit = values.handleSubmit(async (data) => {
    setProblem(null)
    // Left as it was, "When" means now, not when the page was opened.
    const occurred_at = dirtyFields.occurred_at ? data.occurred_at : new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')
    try {
      await log.mutateAsync({ ...data, occurred_at, ...logOn })
      toast(t('done.activityLogged'))
      // Keeping the fields' references lets the focus go straight back to the description.
      values.reset(newActivityDefaults(data.type), { keepFieldsRef: true })
      values.setFocus('description')
    } catch (error) {
      setProblem(showServerErrors(error, values, ACTIVITY_FIELDS).general)
    }
  })

  // On the fields themselves, since the form isn't a control.
  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      void submit()
    }
  }

  return (
    <form id={FORM_ID} tabIndex={-1} className={styles.log} onSubmit={submit} noValidate aria-label={t('actions.logActivity')}>
      <ActivityFields values={values} rows={2} onKeyDown={handleKeyDown} />
      {problem ? (
        <p role="alert" className={form.problem}>
          {problemText(problem)}
        </p>
      ) : null}
      <div className={styles.logEnd}>
        <span className={styles.shortcut}>{t('timeline.shortcut', { key: isMac() ? '⌘' : 'Ctrl' })}</span>
        <Button type="submit" variant="primary" disabled={values.formState.isSubmitting}>
          {t('actions.logActivity')}
        </Button>
      </div>
    </form>
  )
}
