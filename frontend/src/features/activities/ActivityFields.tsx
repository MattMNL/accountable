import type { KeyboardEventHandler } from 'react'
import type { UseFormReturn } from 'react-hook-form'
import { Field, Input, Textarea } from '../../components/Field'
import form from '../../components/Form.module.css'
import { ACTIVITY_TYPES } from '../../lib/meta'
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
  const { register, formState } = values
  const errors = formState.errors
  return (
    <>
      <fieldset className={styles.types}>
        <legend>Type</legend>
        <div className={styles.typeRow}>
          {ACTIVITY_TYPES.map((type) => {
            const Icon = TYPE_ICONS[type.id]
            return (
              <label key={type.id} className={styles.type}>
                <input type="radio" value={type.id} {...register('type')} onKeyDown={onKeyDown} />
                <span>
                  <Icon size={14} aria-hidden="true" />
                  {type.name}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>
      <Field label="Description" required error={errors.description?.message}>
        {(control) => (
          <Textarea
            {...control}
            {...register('description')}
            rows={rows}
            placeholder="What happened, or what's next"
            onKeyDown={onKeyDown}
          />
        )}
      </Field>
      <div className={form.row}>
        <Field label="When" required error={errors.occurred_at?.message}>
          {(control) => <Input {...control} type="datetime-local" {...register('occurred_at')} onKeyDown={onKeyDown} />}
        </Field>
        <Field label="Follow up on" error={errors.follow_up_on?.message}>
          {(control) => <Input {...control} type="date" {...register('follow_up_on')} onKeyDown={onKeyDown} />}
        </Field>
      </div>
    </>
  )
}
