import { zodResolver } from '@hookform/resolvers/zod'
import { useCallback, useEffect, useRef, useState, type SubmitEvent } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '../components/Button'
import { Field, Input, Textarea } from '../components/Field'
import { fieldError } from '../components/fieldError'
import form from '../components/Form.module.css'
import { Panel } from '../components/Panel'
import { useToast } from '../components/Toasts'
import { useLanguage, useText } from '../lib/language'
import { problemText } from '../lib/problems'
import { showServerErrors } from '../lib/serverErrors'
import { useSaveSettings, type Settings } from './api'
import { changedSettings, SETTINGS_FIELDS, settingsInput, settingsSchema, type SettingsInput, type SettingsValues } from './schema'
import styles from './Settings.module.css'

/** The company's details in three panels, with one Save for all of them (SET-2, SET-3). They're the company's, so the
 * browser doesn't offer those of the person who's typing. */
export function SettingsForm({ settings }: { settings: Settings }) {
  const t = useText()
  const save = useSaveSettings()
  const toast = useToast()
  const { values, submit } = useSettingsFields(settings)
  const { register, formState } = values
  const [problem, setProblem] = useState<string | null>(null)
  const saveRef = useRef<HTMLButtonElement>(null)

  // The problem appears above the button that has the focus, and pushes it down, which could be behind the tab bar.
  useEffect(() => {
    if (problem) saveRef.current?.scrollIntoView({ block: 'nearest' })
  }, [problem])

  async function saveChanges(data: SettingsValues): Promise<Settings> {
    setProblem(null)
    const changes = changedSettings(data, settings)
    const saved = Object.keys(changes).length > 0 ? await save.mutateAsync(changes) : settings
    toast(t('done.settingsSaved'))
    return saved
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit(saveChanges, (error) => setProblem(showServerErrors(error, values, SETTINGS_FIELDS).general))
  }

  const error = (field: keyof SettingsInput) => fieldError(formState.errors, field, null)

  return (
    <form className={styles.panels} onSubmit={handleSubmit} noValidate>
      <Panel title={t('settings.company')}>
        <div className={form.form}>
          <Field label={t('settings.companyName')} required error={error('name')} autoFill="off">
            {(control) => <Input {...control} {...register('name')} />}
          </Field>
          <Field label={t('settings.address')} hint={t('settings.addressHint')} error={error('address')} autoFill="off">
            {(control) => <Textarea {...control} {...register('address')} rows={4} />}
          </Field>
          <div className={form.row}>
            <Field label={t('fields.email')} error={error('email')} autoFill="off">
              {(control) => <Input {...control} {...register('email')} type="email" />}
            </Field>
            <Field label={t('fields.phone')} error={error('phone')} autoFill="off">
              {(control) => <Input {...control} {...register('phone')} type="tel" />}
            </Field>
          </div>
        </div>
      </Panel>
      <Panel title={t('settings.taxAndPayment')}>
        <div className={form.form}>
          <div className={form.row}>
            <Field label={t('settings.taxLabel')} hint={t('settings.taxLabelHint')} error={error('tax_label')}>
              {(control) => <Input {...control} {...register('tax_label')} />}
            </Field>
            <Field label={t('settings.taxRate')} hint={t('settings.taxRateHint')} error={error('tax_rate')}>
              {/* An iPhone's number pad has the decimal sign of its own region, which may be the one this page refuses. */}
              {(control) => <Input {...control} {...register('tax_rate')} />}
            </Field>
          </div>
          <div className={form.row}>
            <Field label={t('settings.paymentTerms')} hint={t('settings.paymentTermsHint')} error={error('payment_terms_days')}>
              {(control) => <Input {...control} {...register('payment_terms_days')} inputMode="numeric" />}
            </Field>
          </div>
        </div>
      </Panel>
      <Panel title={t('settings.documentNumbers')}>
        <div className={form.row}>
          <Field label={t('settings.quotePrefix')} hint={t('settings.quotePrefixHint')} error={error('quote_prefix')} autoFill="off">
            {(control) => <Input {...control} {...register('quote_prefix')} autoCapitalize="characters" spellCheck={false} />}
          </Field>
          <Field label={t('settings.invoicePrefix')} hint={t('settings.invoicePrefixHint')} error={error('invoice_prefix')} autoFill="off">
            {(control) => <Input {...control} {...register('invoice_prefix')} autoCapitalize="characters" spellCheck={false} />}
          </Field>
        </div>
      </Panel>
      <div className={styles.save}>
        {problem ? (
          <p role="alert" className={form.problem}>
            {problemText(problem)}
          </p>
        ) : null}
        {/* Not disabled during a save, because that would drop the focus. A second press does nothing instead. */}
        <Button ref={saveRef} type="submit" variant="primary">
          {t('actions.save')}
        </Button>
      </div>
    </form>
  )
}

/** The form's fields, which follow the saved settings while the page is open: a save, someone else's change, and the
 * rate's decimal sign in a new language (detail 31). What's been typed stays, and so do the errors. */
function useSettingsFields(settings: Settings) {
  const { language } = useLanguage()
  const values = useForm<SettingsInput, unknown, SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: settingsInput(settings),
  })
  const { getValues, setValue } = values
  const isSaving = useRef(false)
  const latest = useRef(settings)
  // What each field was last given. One that holds something else has been typed in.
  const given = useRef(settingsInput(settings))

  /** Shows the settings in each field, except where someone has typed since it held `before`. */
  const show = useCallback(
    (next: Settings, before: SettingsInput) => {
      const input = settingsInput(next)
      for (const field of SETTINGS_FIELDS) {
        if (getValues(field) === before[field]) setValue(field, input[field])
      }
      latest.current = next
      given.current = input
    },
    [getValues, setValue],
  )

  // The fields are the browser's own, outside React. The rate's text also depends on the language.
  useEffect(() => {
    if (isSaving.current) latest.current = settings
    else show(settings, given.current)
  }, [settings, language, show])

  /** Checks the fields and saves them with `send`, unless a save is on its way. Until it's done nothing else changes the
   * fields: one that's typed back to what it was would look untouched, and the save would undo it. */
  async function submit(send: (data: SettingsValues) => Promise<Settings>, onRefused: (error: unknown) => void) {
    if (isSaving.current) return
    isSaving.current = true
    try {
      await values.handleSubmit(async (data) => {
        const sent = getValues()
        try {
          show(await send(data), sent)
        } catch (error) {
          onRefused(error)
        }
      })()
    } finally {
      isSaving.current = false
      show(latest.current, given.current)
    }
  }

  return { values, submit }
}
