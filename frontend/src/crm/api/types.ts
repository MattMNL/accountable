// The CRM's API types, written by hand to match backend/accountable/crm/schemas.py. api/types.ts has what every area's
// replies share, and how dates and times are written.
import type { Ref, Stamped } from '../../api/types'
import type { ProductHit } from '../../products/types'

export type StageId = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type StatusId = 'lead' | 'qualified' | 'customer'
export type ActivityType = 'note' | 'call' | 'email' | 'meeting'
/** The CRM's own kinds of record, of all those in lib/paths.ts. */
export type CrmKind = 'organization' | 'contact' | 'deal'
/** One of the CRM's records, by its name. */
export type CrmRef = Ref & { kind: CrmKind }

export type Organization = Stamped & {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contact_count: number
  open_deal_count: number
  open_value: number
}

export type Contact = Stamped & {
  id: number
  first_name: string
  last_name: string | null
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  organization_name: string | null
  status: StatusId
}

export type Deal = Stamped & {
  id: number
  name: string
  organization_id: number
  organization_name: string
  main_contact_id: number | null
  main_contact_name: string | null
  stage: StageId
  value: number
  probability: number
  probability_by_hand: boolean
  close_date: string
  position: number
  furthest_stage: StageId
  is_late: boolean
}

export type OrganizationDetail = Organization & { contacts: Contact[]; deals: Deal[] }
export type ContactDetail = Contact & { deals: Deal[] }

export type Activity = Stamped & {
  id: number
  type: ActivityType
  contact_id: number | null
  deal_id: number | null
  description: string
  occurred_at: string
  follow_up_on: string | null
  done: boolean
  is_overdue: boolean
}

export type TimelineEntry = {
  key: string
  kind: 'activity' | 'stage_changed' | 'status_changed'
  id: number
  type: ActivityType | null
  description: string | null
  from_value: string | null
  to_value: string | null
  occurred_at: string
  recorded_at: string
  follow_up_on: string | null
  done: boolean
  is_overdue: boolean
  is_upcoming: boolean
  editable: boolean
  /** Who logged the activity, or made the stage or status change (WHO-2). */
  by_name: string
  record: CrmRef
  organization: CrmRef | null
}

export type TimelinePage = { entries: TimelineEntry[]; next_before: string | null }

export type MoveResult = { deal: Deal; column: Deal[] }

export type OrganizationImpact = { deals: number; activities: number; contacts: number }
export type ContactImpact = { activities: number; deals: number }
export type DealImpact = { activities: number }

export type SearchHit = CrmRef & { detail: string | null }
export type SearchResults = { organizations: SearchHit[]; contacts: SearchHit[]; deals: SearchHit[]; products: ProductHit[] }

export type Totals = { count: number; value: number; expected: number }
export type PipelineColumn = Totals & { stage: StageId; deals: Deal[] }
export type Pipeline = { columns: PipelineColumn[]; totals: Totals }

export type Figures = {
  open_value: number
  open_count: number
  expected: number
  won_this_month_value: number
  won_this_month_count: number
  won_last_month_value: number
  won_last_month_count: number
  follow_ups_overdue: number
  follow_ups_due: number
}

export type Month = { month: string; value: number; count: number }
export type StageTotals = Totals & { stage: StageId }
export type FunnelStep = { stage: StageId; count: number; value: number; carried: number | null }

export type FollowUp = {
  id: number
  type: ActivityType
  description: string
  follow_up_on: string
  done: boolean
  is_overdue: boolean
  record: CrmRef
  organization: CrmRef | null
}

export type Dashboard = {
  today: string
  figures: Figures
  months: Month[]
  stages: StageTotals[]
  funnel: FunnelStep[]
  follow_ups: FollowUp[]
  recent: TimelineEntry[]
  late_count: number
}
