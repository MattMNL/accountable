// The filter buttons of the CRM's tables: contacts by status and deals by stage, with their counts.
import type { Translate } from '../../lib/language'
import { countBy, type FilterOption } from '../../lib/table'
import type { Contact, Deal, StageId, StatusId } from '../api/types'
import { OPEN_STAGES, STAGE_IDS, stageName, STATUSES, statusName } from './meta'

export type StatusFilter = 'all' | StatusId
export const STATUS_FILTERS: readonly StatusFilter[] = ['all', ...STATUSES]

/** The status filter's buttons, named by `text`, in its language. */
export function statusFilterOptions(contacts: readonly Contact[], text: Translate): FilterOption<StatusFilter>[] {
  const counts = countBy(contacts, (c) => c.status)
  return [
    { id: 'all', label: text('tables.all'), count: contacts.length },
    ...STATUSES.map((id) => ({ id, label: statusName(id), count: counts.get(id) ?? 0 })),
  ]
}

export function matchesStatus(contact: Contact, filter: StatusFilter): boolean {
  return filter === 'all' || contact.status === filter
}

export type StageFilter = 'all' | 'open' | StageId
export const STAGE_FILTERS: readonly StageFilter[] = ['all', 'open', ...STAGE_IDS]

/** The stage filter's buttons, named by `text`, in its language. */
export function stageFilterOptions(deals: readonly Deal[], text: Translate): FilterOption<StageFilter>[] {
  const counts = countBy(deals, (d) => d.stage)
  const open = OPEN_STAGES.reduce((sum, stage) => sum + (counts.get(stage) ?? 0), 0)
  return [
    { id: 'all', label: text('tables.all'), count: deals.length },
    { id: 'open', label: text('tables.open'), count: open },
    ...STAGE_IDS.map((id) => ({ id, label: stageName(id), count: counts.get(id) ?? 0 })),
  ]
}

export function matchesStage(deal: Deal, filter: StageFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'open') return OPEN_STAGES.includes(deal.stage)
  return deal.stage === filter
}
