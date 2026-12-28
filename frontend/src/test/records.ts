// Records for component and unit tests.
import type { Contact, Deal, Organization } from '../crm/api/types'
import type { Product } from '../products/types'

const stamp = '2026-11-01T09:00:00Z'

export function makeOrganization(overrides: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: 'Halcyon Bank',
    website: 'https://www.halcyonbank.example',
    industry: 'Financial services',
    notes: null,
    contact_count: 2,
    open_deal_count: 1,
    open_value: 48_500,
    created_at: stamp,
    updated_at: stamp,
    created_by_name: 'Sample data',
    updated_by_name: 'Sample data',
    ...overrides,
  }
}

export function makeContact(overrides: Partial<Contact> = {}): Contact {
  const first = overrides.first_name ?? 'Grace'
  const last = overrides.last_name === undefined ? 'Liu' : overrides.last_name
  return {
    id: 1,
    first_name: first,
    last_name: last,
    name: last ? `${first} ${last}` : first,
    email: 'grace.liu@halcyonbank.example',
    phone: null,
    job_title: 'Head of Data',
    organization_id: 1,
    organization_name: 'Halcyon Bank',
    status: 'lead',
    created_at: stamp,
    updated_at: stamp,
    created_by_name: 'Sample data',
    updated_by_name: 'Sample data',
    ...overrides,
  }
}

export function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 1,
    name: 'Annual platform subscription',
    organization_id: 1,
    organization_name: 'Halcyon Bank',
    main_contact_id: 1,
    main_contact_name: 'Grace Liu',
    stage: 'proposal',
    value: 48_500,
    probability: 50,
    probability_by_hand: false,
    close_date: '2027-01-14',
    position: 0,
    furthest_stage: 'proposal',
    is_late: false,
    created_at: stamp,
    updated_at: stamp,
    created_by_name: 'Sample data',
    updated_by_name: 'Sample data',
    ...overrides,
  }
}

export function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 1,
    name: 'Training day',
    description: 'One day for up to 12 people.',
    unit_price_cents: 145_000,
    is_active: true,
    created_at: stamp,
    updated_at: stamp,
    created_by_name: 'Sample data',
    updated_by_name: 'Sample data',
    ...overrides,
  }
}
