// The fixed lists, the same as GET /api/meta (backend/accountable/crm/meta.py), and their names in the chosen language.
// navigation.spec.ts checks that the two agree, the English names too.
import { t } from '../../lib/language'
import { en } from '../../locales/en'
import type { ActivityType, StageId, StatusId } from '../api/types'

export type Stage = { id: StageId; probability: number }

export const STAGES: readonly Stage[] = [
  { id: 'new', probability: 10 },
  { id: 'qualified', probability: 25 },
  { id: 'proposal', probability: 50 },
  { id: 'negotiation', probability: 75 },
  { id: 'won', probability: 100 },
  { id: 'lost', probability: 0 },
]

export const STAGE_IDS: readonly StageId[] = STAGES.map((s) => s.id)
export const OPEN_STAGES: readonly StageId[] = ['new', 'qualified', 'proposal', 'negotiation']
export const CLOSED_STAGES: readonly StageId[] = ['won', 'lost']

export const STATUSES: readonly StatusId[] = ['lead', 'qualified', 'customer']

export const ACTIVITY_TYPES: readonly ActivityType[] = ['note', 'call', 'email', 'meeting']

/** The industries, in the order a form lists them. An industry is stored as its English name, which is also its key in
 * the catalogues (Decision 42). */
export const INDUSTRIES: readonly string[] = Object.keys(en.industries)

type FixedList = 'stages' | 'statuses' | 'activityTypes' | 'industries'

/** A fixed name in the chosen language, found by what's stored, which stands in for one the catalogues don't have. */
function nameOf(list: FixedList, stored: string): string {
  return Object.hasOwn(en[list], stored) ? (t as (key: string) => string)(`${list}.${stored}`) : stored
}

/** "Proposal", "Offerte" or "Propuesta". A component that shows a fixed name uses useText too, so that it draws again in
 * a new language. */
export function stageName(id: StageId): string {
  return nameOf('stages', id)
}

export function statusName(id: StatusId): string {
  return nameOf('statuses', id)
}

export function activityTypeName(id: ActivityType): string {
  return nameOf('activityTypes', id)
}

/** An industry's name, from the English one that's stored. */
export function industryName(stored: string): string {
  return nameOf('industries', stored)
}

export function usualProbability(id: StageId): number {
  return STAGES.find((stage) => stage.id === id)?.probability ?? 0
}

export function isOpenStage(id: StageId): boolean {
  return OPEN_STAGES.includes(id)
}
