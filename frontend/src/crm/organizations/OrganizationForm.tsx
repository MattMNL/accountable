import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '../../components/Button'
import { Dialog, DialogFooter } from '../../components/Dialog'
import { Field, Input, Select, Textarea } from '../../components/Field'
import { fieldError } from '../../components/fieldError'
import form from '../../components/Form.module.css'
import { useToast } from '../../components/Toasts'
import { useText } from '../../lib/language'
import { problemText } from '../../lib/problems'
import { showServerErrors, type SaveProblem } from '../../lib/serverErrors'
import type { Organization } from '../api/types'
import { INDUSTRIES, industryName } from '../lib/meta'
import { useSaveOrganization } from './api'
import { ORGANIZATION_FIELDS, organizationDefaults, organizationSchema, type OrganizationInput, type OrganizationValues } from './schema'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The organization to edit; a new one when left out. */
  organization?: Organization
  onSaved?: (organization: Organization) => void
}

export function OrganizationForm({ open, onOpenChange, organization, onSaved }: Props) {
  const t = useText()
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? t('actions.editRecord', { name: organization.name }) : t('actions.addOrganization')}
    >
      <OrganizationFields
        organization={organization}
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

function OrganizationFields({
  organization,
  onCancel,
  onSaved,
}: {
  organization?: Organization
  onCancel: () => void
  onSaved: (organization: Organization) => void
}) {
  const t = useText()
  const values = useForm<OrganizationInput, unknown, OrganizationValues>({
    resolver: zodResolver(organizationSchema),
    defaultValues: organizationDefaults(organization),
  })
  const { register, formState } = values
  const save = useSaveOrganization()
  const toast = useToast()
  const [problem, setProblem] = useState<SaveProblem>(NO_PROBLEM)

  const submit = values.handleSubmit(async (data) => {
    setProblem(NO_PROBLEM)
    try {
      const saved = await save.mutateAsync({ id: organization?.id, values: data })
      toast(organization ? t('done.organizationSaved') : t('done.organizationAdded'))
      onSaved(saved)
    } catch (error) {
      setProblem(showServerErrors(error, values, ORGANIZATION_FIELDS))
    }
  })

  const error = (field: string) => fieldError(formState.errors, field, problem.duplicate)

  return (
    <form className={form.form} onSubmit={submit} noValidate>
      <Field label={t('fields.name')} required error={error('name')}>
        {(control) => <Input {...control} {...register('name')} autoComplete="organization" />}
      </Field>
      <Field label={t('fields.website')} error={error('website')}>
        {(control) => <Input {...control} {...register('website')} inputMode="url" placeholder={t('records.websiteExample')} />}
      </Field>
      <Field label={t('fields.industry')} error={error('industry')}>
        {(control) => (
          <Select {...control} {...register('industry')}>
            <option value="">{t('records.noIndustry')}</option>
            {INDUSTRIES.map((industry) => (
              <option key={industry} value={industry}>
                {industryName(industry)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label={t('fields.notes')} error={error('notes')}>
        {(control) => <Textarea {...control} {...register('notes')} rows={4} />}
      </Field>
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
          {organization ? t('actions.save') : t('actions.addOrganization')}
        </Button>
      </DialogFooter>
    </form>
  )
}
