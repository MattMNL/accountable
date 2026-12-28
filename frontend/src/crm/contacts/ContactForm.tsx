import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Button } from '../../components/Button'
import { Dialog, DialogFooter } from '../../components/Dialog'
import { Field, Input, Select } from '../../components/Field'
import { fieldError } from '../../components/fieldError'
import form from '../../components/Form.module.css'
import { useToast } from '../../components/Toasts'
import { useText } from '../../lib/language'
import { problemText } from '../../lib/problems'
import { showServerErrors, type SaveProblem } from '../../lib/serverErrors'
import { useByName } from '../../lib/useByName'
import type { Contact } from '../api/types'
import { STATUSES, statusName } from '../lib/meta'
import { useOrganizations } from '../organizations/api'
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
  const t = useText()
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? t('actions.editRecord', { name: contact.name }) : t('actions.addContact')}
    >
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
  const t = useText()
  const values = useForm<ContactInput, unknown, ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: contactDefaults(contact, defaults),
  })
  const { register, formState } = values
  const organizations = useOrganizations()
  const choices = useByName(organizations.data)
  const save = useSaveContact()
  const toast = useToast()
  const [problem, setProblem] = useState<SaveProblem>(NO_PROBLEM)

  const submit = values.handleSubmit(async (data) => {
    setProblem(NO_PROBLEM)
    try {
      const saved = await save.mutateAsync({ id: contact?.id, values: data })
      toast(contact ? t('done.contactSaved') : t('done.contactAdded'))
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
        <Field label={t('fields.first_name')} required error={error('first_name')}>
          {(control) => <Input {...control} {...register('first_name')} autoComplete="given-name" />}
        </Field>
        <Field label={t('fields.last_name')} error={error('last_name')}>
          {(control) => <Input {...control} {...register('last_name')} autoComplete="family-name" />}
        </Field>
      </div>
      <Field label={t('fields.email')} error={error('email')}>
        {(control) => (
          <Input {...control} {...register('email')} type="email" autoComplete="email" placeholder={t('records.emailExample')} />
        )}
      </Field>
      <div className={form.row}>
        <Field label={t('fields.phone')} error={error('phone')}>
          {(control) => <Input {...control} {...register('phone')} type="tel" autoComplete="tel" />}
        </Field>
        <Field label={t('fields.job_title')} error={error('job_title')}>
          {(control) => <Input {...control} {...register('job_title')} autoComplete="organization-title" />}
        </Field>
      </div>
      <div className={form.row}>
        <Field label={t('fields.organization')} error={error('organization_id')}>
          {(control) => (
            <Controller
              control={values.control}
              name="organization_id"
              render={({ field }) => (
                <Select {...control} {...field}>
                  <option value="">{t('records.noOrganization')}</option>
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
        <Field label={t('fields.status')} required error={error('status')}>
          {(control) => (
            <Select {...control} {...register('status')}>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {statusName(status)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      {problem.general ? (
        <p role="alert" className={form.problem}>
          {problemText(problem.general)}
        </p>
      ) : null}
      <DialogFooter>
        <Button variant="subtle" onClick={onCancel}>
          {t('actions.cancel')}
        </Button>
        <Button type="submit" variant="primary" disabled={formState.isSubmitting}>
          {contact ? t('actions.save') : t('actions.addContact')}
        </Button>
      </DialogFooter>
    </form>
  )
}
