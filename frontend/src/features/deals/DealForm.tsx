import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Controller, useForm, useWatch, type UseFormReturn } from 'react-hook-form'
import type { Deal, StageId } from '../../api/types'
import { Button } from '../../components/Button'
import { Dialog, DialogFooter } from '../../components/Dialog'
import { Field, Input, Select } from '../../components/Field'
import form from '../../components/Form.module.css'
import { useToast } from '../../components/Toasts'
import { MESSAGES } from '../../lib/forms'
import { CLOSED_STAGES, STAGES, stageName, usualProbability } from '../../lib/meta'
import { showServerErrors, type SaveProblem } from '../../lib/serverErrors'
import { compareText } from '../../lib/table'
import { useOrganization, useOrganizations } from '../organizations/api'
import { fieldError } from '../shared/fieldError'
import { useSaveDeal } from './api'
import {
  DEAL_FIELDS,
  dealDefaults,
  dealSchema,
  defaultCloseDate,
  editedDealPayload,
  newDealPayload,
  type DealDefaults,
  type DealInput,
  type DealValues,
} from './schema'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  deal?: Deal
  /** For a new deal: its organization, main contact or stage, such as a pipeline column's. */
  defaults?: DealDefaults
  onSaved?: (deal: Deal) => void
}

export function DealForm({ open, onOpenChange, deal, defaults, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={deal ? `Edit ${deal.name}` : 'Add deal'}>
      <DealFields
        deal={deal}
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

type DealFormValues = UseFormReturn<DealInput, unknown, DealValues>
type FieldErrorOf = (field: string) => ReactNode

function DealFields({
  deal,
  defaults,
  onCancel,
  onSaved,
}: {
  deal?: Deal
  defaults?: DealDefaults
  onCancel: () => void
  onSaved: (deal: Deal) => void
}) {
  const initial = useMemo(() => dealDefaults(deal, defaults), [deal, defaults])
  const values = useForm<DealInput, unknown, DealValues>({ resolver: zodResolver(dealSchema), defaultValues: initial })
  const { register, formState, setValue, getFieldState } = values
  // React Hook Form keeps only the form state that a render reads, so read it here.
  const { dirtyFields } = formState
  const save = useSaveDeal()
  const toast = useToast()
  const [problem, setProblem] = useState<SaveProblem>(NO_PROBLEM)
  const stage = useWatch({ control: values.control, name: 'stage' }) as StageId

  // A new stage brings its usual probability, and for a new deal its usual close date.
  function changeStage(next: StageId) {
    if (!getFieldState('probability').isDirty) setValue('probability', '')
    if (!deal && !getFieldState('close_date').isDirty) setValue('close_date', defaultCloseDate(next))
  }

  const submit = values.handleSubmit(async (data) => {
    setProblem(NO_PROBLEM)
    const payload = deal ? editedDealPayload(data, dirtyFields) : newDealPayload(data)
    try {
      const saved = Object.keys(payload).length > 0 || !deal ? await save.mutateAsync({ id: deal?.id, values: payload }) : deal
      toast(deal ? 'Deal saved' : 'Deal added')
      onSaved(saved)
    } catch (error) {
      setProblem(showServerErrors(error, values, DEAL_FIELDS))
    }
  })

  const error = (field: string) => fieldError(formState.errors, field, problem.duplicate)
  const stageField = register('stage', { onChange: (event) => changeStage(event.target.value as StageId) })

  return (
    <form className={form.form} onSubmit={submit} noValidate>
      <Field label="Name" required error={error('name')}>
        {(control) => <Input {...control} {...register('name')} />}
      </Field>
      <OrganizationFields values={values} deal={deal} initial={initial} error={error} />
      <div className={form.row}>
        <Field label="Stage" required error={error('stage')}>
          {(control) => (
            <Select {...control} {...stageField}>
              {STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Value" required error={error('value')}>
          {(control) => <Input {...control} {...register('value')} inputMode="numeric" placeholder="$0" />}
        </Field>
      </div>
      <div className={form.row}>
        <ProbabilityField values={values} stage={stage} error={error} />
        <Field label="Close date" required error={error('close_date')}>
          {(control) => <Input {...control} {...register('close_date')} type="date" />}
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
          {deal ? 'Save' : 'Add deal'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** The organization, and the main contact, who must work there (BR-4). A deal keeps one who has
 * since moved, until its organization changes (Decision 5). */
function OrganizationFields({
  values,
  deal,
  initial,
  error,
}: {
  values: DealFormValues
  deal?: Deal
  initial: DealInput
  error: FieldErrorOf
}) {
  const { control, setValue } = values
  const [organizationId, contactId] = useWatch({ control, name: ['organization_id', 'main_contact_id'] })

  const organizations = useOrganizations()
  const choices = useMemo(() => [...(organizations.data ?? [])].sort((a, b) => compareText(a.name, b.name)), [organizations.data])
  const organization = useOrganization(organizationId ? Number(organizationId) : null)
  const people = organization.data?.id === Number(organizationId) ? organization.data.contacts : undefined
  // The chosen contact's name, kept from when they were picked or the organization changed, for
  // the hint if the new organization's people don't include them.
  const [remembered, setRemembered] = useState<{ id: string; name: string } | null>(null)
  function rememberName(id: string) {
    const name =
      people?.find((person) => String(person.id) === id)?.name ?? (String(deal?.main_contact_id) === id ? deal?.main_contact_name : null)
    if (name) setRemembered({ id, name })
  }

  const keepsMovedContact = organizationId === initial.organization_id && contactId === initial.main_contact_id && contactId !== ''
  useEffect(() => {
    if (!people || contactId === '' || keepsMovedContact) return
    if (!people.some((person) => String(person.id) === contactId)) {
      setValue('main_contact_id', '', { shouldDirty: true })
    }
  }, [people, contactId, keepsMovedContact, setValue])

  // Said while the field is empty because the organization's people don't include the contact.
  const cleared =
    contactId === '' && remembered && people && !people.some((person) => String(person.id) === remembered.id) ? remembered.name : null
  const organizationName = choices.find((o) => String(o.id) === organizationId)?.name

  return (
    <div className={form.row}>
      <Field label="Organization" required error={error('organization_id')}>
        {(field) => (
          <Controller
            control={control}
            name="organization_id"
            render={({ field: input }) => (
              <Select
                {...field}
                {...input}
                onChange={(event) => {
                  rememberName(contactId)
                  input.onChange(event)
                }}
              >
                <option value="">Choose an organization</option>
                {deal && !choices.some((o) => o.id === deal.organization_id) ? (
                  <option value={String(deal.organization_id)}>{deal.organization_name}</option>
                ) : null}
                {choices.map((o) => (
                  <option key={o.id} value={String(o.id)}>
                    {o.name}
                  </option>
                ))}
              </Select>
            )}
          />
        )}
      </Field>
      <Field
        label="Main contact"
        error={error('main_contact_id')}
        hint={cleared && organizationName ? `${cleared} isn't at ${organizationName}, so the deal has no main contact now.` : undefined}
      >
        {(field) => (
          <Controller
            control={control}
            name="main_contact_id"
            render={({ field: input }) => (
              <Select
                {...field}
                {...input}
                disabled={!organizationId}
                onChange={(event) => {
                  input.onChange(event)
                  rememberName(event.target.value)
                }}
              >
                <option value="">{organizationId ? 'No main contact' : 'Choose an organization first'}</option>
                {keepsMovedContact && !people?.some((p) => String(p.id) === contactId) ? (
                  <option value={contactId}>{deal?.main_contact_name ?? 'Current main contact'}</option>
                ) : null}
                {(people ?? []).map((person) => (
                  <option key={person.id} value={String(person.id)}>
                    {person.name}
                  </option>
                ))}
              </Select>
            )}
          />
        )}
      </Field>
    </div>
  )
}

/** Fixed at Won and Lost; otherwise a number, or empty for the stage's usual one. */
function ProbabilityField({ values, stage, error }: { values: DealFormValues; stage: StageId; error: FieldErrorOf }) {
  if (CLOSED_STAGES.includes(stage)) {
    return (
      <Field key="fixed" label="Probability" hint={MESSAGES.fixedProbability}>
        {(control) => <Input {...control} value={`${usualProbability(stage)}%`} disabled readOnly />}
      </Field>
    )
  }
  return (
    <Field
      key="chosen"
      label="Probability"
      error={error('probability')}
      hint={`Leave empty for ${stageName(stage)}'s usual ${usualProbability(stage)}%.`}
    >
      {(control) => (
        <Input {...control} {...values.register('probability')} inputMode="numeric" placeholder={`${usualProbability(stage)}%`} />
      )}
    </Field>
  )
}
