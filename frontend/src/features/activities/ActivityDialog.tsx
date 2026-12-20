import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import type { TimelineEntry } from '../../api/types'
import { Button } from '../../components/Button'
import { Dialog, DialogFooter } from '../../components/Dialog'
import form from '../../components/Form.module.css'
import { useToast } from '../../components/Toasts'
import { activityTypeName } from '../../lib/meta'
import { showServerErrors } from '../../lib/serverErrors'
import { ActivityFields } from './ActivityFields'
import { useUpdateActivity } from './api'
import { ACTIVITY_FIELDS, activityDefaults, activitySchema, type ActivityInput, type ActivityValues } from './schema'

type Props = { entry: TimelineEntry | null; onOpenChange: (open: boolean) => void }

/** Edits a logged activity. It stays on the contact or deal it was logged on (Decision 7). */
export function ActivityDialog({ entry, onOpenChange }: Props) {
  return (
    <Dialog
      open={entry !== null}
      onOpenChange={onOpenChange}
      title={entry?.type ? `Edit ${activityTypeName(entry.type).toLowerCase()}` : 'Edit activity'}
    >
      {entry ? <EditFields entry={entry} onDone={() => onOpenChange(false)} /> : null}
    </Dialog>
  )
}

function EditFields({ entry, onDone }: { entry: TimelineEntry; onDone: () => void }) {
  const values = useForm<ActivityInput, unknown, ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: activityDefaults(entry),
  })
  const update = useUpdateActivity()
  const toast = useToast()
  const [problem, setProblem] = useState<string | null>(null)
  // React Hook Form keeps only the form state that a render reads, so read it here.
  const { dirtyFields } = values.formState

  const submit = values.handleSubmit(async (data) => {
    setProblem(null)
    const changes = Object.fromEntries(ACTIVITY_FIELDS.filter((field) => dirtyFields[field]).map((field) => [field, data[field]]))
    try {
      if (Object.keys(changes).length > 0) await update.mutateAsync({ id: entry.id, values: changes })
      toast('Activity saved')
      onDone()
    } catch (error) {
      setProblem(showServerErrors(error, values, ACTIVITY_FIELDS).general)
    }
  })

  return (
    <form className={form.form} onSubmit={submit} noValidate>
      <ActivityFields values={values} />
      {problem ? (
        <p role="alert" className={form.problem}>
          {problem}
        </p>
      ) : null}
      <DialogFooter>
        <Button variant="subtle" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={values.formState.isSubmitting}>
          Save
        </Button>
      </DialogFooter>
    </form>
  )
}
