import type { KeyboardEventHandler } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { Field, Input, Textarea } from '../../components/Field'
import { fieldError } from '../../components/fieldError'
import form from '../../components/Form.module.css'
import { useText } from '../../lib/language'
import { ACTIVITY_TYPES, activityTypeName } from '../lib/meta'
import styles from './Activity.module.css'
import type { ActivityInput, ActivityValues } from './schema'
import { TYPE_ICONS } from './TimelineEntry'

type Props = {
  values: UseFormReturn<ActivityInput, unknown, ActivityValues>
  rows?: number
  /** A key pressed in any of the fields, such as Ctrl+Enter to save. */
  onKeyDown?: KeyboardEventHandler<HTMLElement>
}

/** The type, description, when it happened and the follow-up date, for logging and editing. */
export function ActivityFields({ values, rows = 3, onKeyDown }: Props) {
  const t = useText()
  const { register, formState } = values
  const error = (field: keyof ActivityInput) => fieldError(formState.errors, field, null)
  return (
    <>
      <fieldset className={styles.types}>
        <legend>{t('fields.type')}</legend>
        <div className={styles.typeRow}>
          {ACTIVITY_TYPES.map((type) => {
            const Icon = TYPE_ICONS[type]
            return (
              <label key={type} className={styles.type}>
                <input type="radio" value={type} {...register('type')} onKeyDown={onKeyDown} />
                <span>
                  <Icon size={14} aria-hidden="true" />
                  {activityTypeName(type)}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>
      <Field label={t('fields.description')} required error={error('description')}>
        {(control) => (
          <Textarea {...control} {...register('description')} rows={rows} placeholder={t('timeline.placeholder')} onKeyDown={onKeyDown} />
        )}
      </Field>
      <div className={form.row}>
        <Field label={t('fields.when')} required error={error('occurred_at')}>
          {(control) => <Input {...control} type="datetime-local" {...register('occurred_at')} onKeyDown={onKeyDown} />}
        </Field>
        <Field label={t('fields.follow_up_on')} error={error('follow_up_on')}>
          {(control) => <Input {...control} type="date" {...register('follow_up_on')} onKeyDown={onKeyDown} />}
        </Field>
      </div>
    </>
  )
}
