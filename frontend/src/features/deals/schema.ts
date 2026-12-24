import { z } from 'zod'
import type { Deal, StageId } from '../../api/types'
import { addDaysISO, todayISO } from '../../lib/dates'
import { optionalId, readWhole, requiredChoice, requiredDate, requiredText, wholeNumber } from '../../lib/forms'
import { CLOSED_STAGES, STAGE_IDS } from '../../lib/meta'
import { problem } from '../../lib/problems'

/** DEAL-1: a name, an organization, a stage, a value and a close date; the main contact and a
 * probability set by hand are optional. An empty probability means the stage's usual one. */
export const dealSchema = z
  .object({
    name: requiredText(120, 'enter_name'),
    organization_id: z
      .string()
      .refine((value) => value !== '', problem('choose_organization'))
      .transform(Number),
    main_contact_id: optionalId,
    stage: requiredChoice(STAGE_IDS),
    value: wholeNumber(0, 100_000_000, 'enter_value'),
    probability: z.string(),
    close_date: requiredDate,
  })
  .superRefine((deal, context) => {
    if (deal.probability.trim() === '' || CLOSED_STAGES.includes(deal.stage)) return
    const number = readWhole(deal.probability.replace(/%$/, ''))
    if (number === null || number > 100) context.addIssue({ code: 'custom', path: ['probability'], message: problem('enter_probability') })
  })
  .transform((deal) => ({
    ...deal,
    probability:
      CLOSED_STAGES.includes(deal.stage) || deal.probability.trim() === '' ? null : readWhole(deal.probability.replace(/%$/, '')),
  }))

export type DealInput = z.input<typeof dealSchema>
export type DealValues = z.output<typeof dealSchema>
export type DealPayload = Omit<DealValues, 'probability'> & { probability?: number | null }

export const DEAL_FIELDS = ['name', 'organization_id', 'main_contact_id', 'stage', 'value', 'probability', 'close_date'] as const

export type DealDefaults = { organization_id?: number; main_contact_id?: number; stage?: StageId }

/** A new deal closes in 30 days, or today if it starts at Won or Lost (detail 4). */
export function defaultCloseDate(stage: StageId, today = todayISO()): string {
  return CLOSED_STAGES.includes(stage) ? today : addDaysISO(today, 30)
}

/** The form's starting values: the deal's own, or those of a new deal, which can start at an
 * organization, a main contact or a stage, such as a pipeline column's. */
export function dealDefaults(deal?: Deal, defaults: DealDefaults = {}): DealInput {
  if (deal) return dealValues(deal)
  const stage = defaults.stage ?? 'new'
  return {
    name: '',
    organization_id: defaults.organization_id ? String(defaults.organization_id) : '',
    main_contact_id: defaults.main_contact_id ? String(defaults.main_contact_id) : '',
    stage,
    value: '',
    probability: '',
    close_date: defaultCloseDate(stage),
  }
}

function dealValues(deal: Deal): DealInput {
  return {
    name: deal.name,
    organization_id: String(deal.organization_id),
    main_contact_id: deal.main_contact_id ? String(deal.main_contact_id) : '',
    stage: deal.stage,
    value: String(deal.value),
    probability: deal.probability_by_hand ? String(deal.probability) : '',
    close_date: deal.close_date,
  }
}

/** What a new deal sends: the probability only when it was set by hand. */
export function newDealPayload(values: DealValues): Partial<DealPayload> {
  const { probability, ...rest } = values
  return probability === null ? rest : { ...rest, probability }
}

/** What an edit sends: only the fields that changed, so the server's stage rules decide the
 * rest. A probability cleared by hand goes back to the stage's usual one (null). */
export function editedDealPayload(values: DealValues, dirty: Partial<Record<keyof DealInput, unknown>>): Partial<DealPayload> {
  const payload: Partial<DealPayload> = {}
  for (const field of DEAL_FIELDS) {
    if (!dirty[field] || field === 'probability') continue
    Object.assign(payload, { [field]: values[field] })
  }
  if (dirty.probability && !CLOSED_STAGES.includes(values.stage)) payload.probability = values.probability
  return payload
}
