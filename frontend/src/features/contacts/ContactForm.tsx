import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import type { Contact } from '../../api/types'
import { Button } from '../../components/Button'
import { Dialog, DialogFooter } from '../../components/Dialog'
import { Field, Input, Select } from '../../components/Field'
import form from '../../components/Form.module.css'
import { useToast } from '../../components/Toasts'
import { STATUSES } from '../../lib/meta'
import { showServerErrors, type SaveProblem } from '../../lib/serverErrors'
import { compareText } from '../../lib/table'
import { useOrganizations } from '../organizations/api'
import { fieldError } from '../shared/fieldError'
import { useSaveContact } from './api'
import { CONTACT_FIELDS, contactDefaults, contactSchema, type ContactInput, type ContactValues } from './schema'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  contact?: Contact
  defaults?: { organization_id?: number }
  onSaved?: (contact: Contact) => void
}

export function ContactForm({ open, onOpenChange, contact, defaults, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={contact ? `Edit ${contact.name}` : 'Add contact'}>
      <ContactFields
        contact={contact}
        defaults={defaults}
        onCancel={() => onOpenChange(false)}
        onSaved={(saved) => {
          onOpenChange(false)
          onSaved?.(saved)
        }}
      />
    </Dialog>
  )
}

const NO_PROBLEM: SaveProblem = { general: null, duplicate: null }

function ContactFields({
  contact,
  defaults,
  onCancel,
  onSaved,
}: {
  contact?: Contact
  defaults?: { organization_id?: number }
  onCancel: () => void
  onSaved: (contact: Contact) => void
}) {
  const values = useForm<ContactInput, unknown, ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: contactDefaults(contact, defaults),
  })
  const { register, formState } = values
  const organizations = useOrganizations()
  const choices = useMemo(() => [...(organizations.data ?? [])].sort((a, b) => compareText(a.name, b.name)), [organizations.data])
  const save = useSaveContact()
  const toast = useToast()
  const [problem, setProblem] = useState<SaveProblem>(NO_PROBLEM)

  const submit = values.handleSubmit(async (data) => {
    setProblem(NO_PROBLEM)
    try {
      const saved = await save.mutateAsync({ id: contact?.id, values: data })
      toast(contact ? 'Contact saved' : 'Contact added')
      onSaved(saved)
    } catch (error) {
      setProblem(showServerErrors(error, values, CONTACT_FIELDS))
    }
  })

  const error = (field: string) => fieldError(formState.errors, field, problem.duplicate)
  const current = contact?.organization_id

  return (
    <form className={form.form} onSubmit={submit} noValidate>
      <div className={form.row}>
        <Field label="First name" required error={error('first_name')}>
          {(control) => <Input {...control} {...register('first_name')} autoComplete="given-name" />}
        </Field>
        <Field label="Last name" error={error('last_name')}>
          {(control) => <Input {...control} {...register('last_name')} autoComplete="family-name" />}
        </Field>
      </div>
      <Field label="Email" error={error('email')}>
        {(control) => <Input {...control} {...register('email')} type="email" autoComplete="email" placeholder="name@company.com" />}
      </Field>
      <div className={form.row}>
        <Field label="Phone" error={error('phone')}>
          {(control) => <Input {...control} {...register('phone')} type="tel" autoComplete="tel" />}
        </Field>
        <Field label="Job title" error={error('job_title')}>
          {(control) => <Input {...control} {...register('job_title')} autoComplete="organization-title" />}
        </Field>
      </div>
      <div className={form.row}>
        <Field label="Organization" error={error('organization_id')}>
          {(control) => (
            <Controller
              control={values.control}
              name="organization_id"
              render={({ field }) => (
                <Select {...control} {...field}>
                  <option value="">No organization</option>
                  {current && !choices.some((o) => o.id === current) && contact?.organization_name ? (
                    <option value={String(current)}>{contact.organization_name}</option>
                  ) : null}
                  {choices.map((organization) => (
                    <option key={organization.id} value={String(organization.id)}>
                      {organization.name}
                    </option>
                  ))}
                </Select>
              )}
            />
          )}
        </Field>
        <Field label="Status" required error={error('status')}>
          {(control) => (
            <Select {...control} {...register('status')}>
              {STATUSES.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      {problem.general ? (
        <p role="alert" className={form.problem}>
          {problem.general}
        </p>
      ) : null}
      <DialogFooter>
        <Button variant="subtle" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={formState.isSubmitting}>
          {contact ? 'Save' : 'Add contact'}
        </Button>
      </DialogFooter>
    </form>
  )
}
