// The fixed lists, the same as GET /api/meta (backend/accountable/meta.py).
// navigation.spec.ts checks the two agree.
import type { ActivityType, StageId, StatusId } from '../api/types'

export type Stage = { id: StageId; name: string; probability: number }

export const STAGES: readonly Stage[] = [
  { id: 'new', name: 'New', probability: 10 },
  { id: 'qualified', name: 'Qualified', probability: 25 },
  { id: 'proposal', name: 'Proposal', probability: 50 },
  { id: 'negotiation', name: 'Negotiation', probability: 75 },
  { id: 'won', name: 'Won', probability: 100 },
  { id: 'lost', name: 'Lost', probability: 0 },
]

export const STAGE_IDS: readonly StageId[] = STAGES.map((s) => s.id)
export const OPEN_STAGES: readonly StageId[] = ['new', 'qualified', 'proposal', 'negotiation']
export const CLOSED_STAGES: readonly StageId[] = ['won', 'lost']

export const STATUSES: readonly { id: StatusId; name: string }[] = [
  { id: 'lead', name: 'Lead' },
  { id: 'qualified', name: 'Qualified' },
  { id: 'customer', name: 'Customer' },
]

export const ACTIVITY_TYPES: readonly { id: ActivityType; name: string }[] = [
  { id: 'note', name: 'Note' },
  { id: 'call', name: 'Call' },
  { id: 'email', name: 'Email' },
  { id: 'meeting', name: 'Meeting' },
]

export const INDUSTRIES: readonly string[] = [
  'Software & IT',
  'Financial services',
  'Healthcare',
  'Manufacturing',
  'Retail & e-commerce',
  'Education',
  'Professional services',
  'Logistics & transport',
  'Media & marketing',
  'Real estate & construction',
  'Energy & utilities',
  'Hospitality & travel',
  'Non-profit',
  'Public sector',
  'Other',
]

const byStage = new Map(STAGES.map((s) => [s.id, s]))

export function stageName(id: StageId): string {
  return byStage.get(id)?.name ?? id
}

export function usualProbability(id: StageId): number {
  return byStage.get(id)?.probability ?? 0
}

export function isOpenStage(id: StageId): boolean {
  return OPEN_STAGES.includes(id)
}

export function statusName(id: StatusId): string {
  return STATUSES.find((s) => s.id === id)?.name ?? id
}

export function activityTypeName(id: ActivityType): string {
  return ACTIVITY_TYPES.find((t) => t.id === id)?.name ?? id
}
