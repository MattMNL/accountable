// Reads the tests' data straight from the API, to check what a page shows or what an action did.

import type { APIRequestContext } from '@playwright/test'
import { expect } from '@playwright/test'

export async function getJson<T>(request: APIRequestContext, path: string): Promise<T> {
  const response = await request.get(path)
  expect(response.ok(), `GET ${path} answered ${response.status()}`).toBe(true)
  return (await response.json()) as T
}

export async function statusOf(request: APIRequestContext, path: string): Promise<number> {
  return (await request.get(path)).status()
}

export type Organization = {
  id: number
  name: string
  industry: string | null
  website: string | null
  contact_count: number
  open_deal_count: number
  open_value: number
}
export type Contact = {
  id: number
  name: string
  first_name: string
  last_name: string | null
  email: string | null
  organization_id: number | null
  organization_name: string | null
  job_title: string | null
  status: 'lead' | 'qualified' | 'customer'
}
export type Deal = {
  id: number
  name: string
  organization_id: number
  organization_name: string
  main_contact_id: number | null
  main_contact_name: string | null
  stage: string
  value: number
  probability: number
  probability_by_hand: boolean
  close_date: string
  is_late: boolean
  furthest_stage: string
  created_at: string
}
export type Product = {
  id: number
  name: string
  description: string | null
  unit_price_cents: number
  is_active: boolean
}
export type Entry = {
  key: string
  kind: 'activity' | 'stage_changed' | 'status_changed'
  id: number
  type: string | null
  description: string | null
  from_value: string | null
  to_value: string | null
  done: boolean
  follow_up_on: string | null
  occurred_at: string
  recorded_at: string
  is_upcoming: boolean
  editable: boolean
  record: { kind: string; id: number; name: string }
}
export type TimelinePage = { entries: Entry[]; next_before: string | null }

export type Totals = { count: number; value: number; expected: number }
export type Pipeline = { columns: (Totals & { stage: string; deals: Deal[] })[]; totals: Totals }
