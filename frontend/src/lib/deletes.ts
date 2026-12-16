// The words of each delete dialog (DEL-1). A line with a count of zero is left out.
import type { ActivityType, ContactImpact, DealImpact, OrganizationImpact } from '../api/types'
import { formatCount, noun } from './format'
import { activityTypeName } from './meta'

export type DeleteQuestion = {
  title: string
  /** The lines of the body; the last is always "You can't undo this." Null while the counts load. */
  body: string[] | null
  confirm: string
  /** "Organization deleted", for the message afterwards. */
  done: string
}

const CANT_UNDO = "You can't undo this."
const ACTIVITIES = noun('activity', 'activities')

export function deleteOrganizationQuestion(name: string, impact: OrganizationImpact): DeleteQuestion {
  const body: string[] = []
  if (impact.deals > 0) {
    const deals = `its ${formatCount(impact.deals, 'deal')}`
    const owner = impact.deals === 1 ? 'its' : 'their'
    body.push(
      impact.activities > 0
        ? `This also deletes ${deals} and ${owner} ${formatCount(impact.activities, ACTIVITIES)}.`
        : `This also deletes ${deals}.`,
    )
  }
  if (impact.contacts > 0) {
    const verb = impact.contacts === 1 ? 'stays' : 'stay'
    body.push(`Its ${formatCount(impact.contacts, 'contact')} ${verb}, without an organization.`)
  }
  body.push(CANT_UNDO)
  return { title: `Delete ${name}?`, body, confirm: 'Delete organization', done: 'Organization deleted' }
}

export function deleteContactQuestion(name: string, impact: ContactImpact): DeleteQuestion {
  const body: string[] = []
  if (impact.activities > 0) {
    body.push(`This also deletes the ${formatCount(impact.activities, ACTIVITIES)} logged on them.`)
  }
  if (impact.deals > 0) {
    const verb = impact.deals === 1 ? 'stays' : 'stay'
    body.push(`Their ${formatCount(impact.deals, 'deal')} ${verb}, without a main contact.`)
  }
  body.push(CANT_UNDO)
  return { title: `Delete ${name}?`, body, confirm: 'Delete contact', done: 'Contact deleted' }
}

export function deleteDealQuestion(name: string, impact: DealImpact): DeleteQuestion {
  const body: string[] = []
  if (impact.activities > 0) body.push(`This also deletes its ${formatCount(impact.activities, ACTIVITIES)}.`)
  body.push(CANT_UNDO)
  return { title: `Delete ${name}?`, body, confirm: 'Delete deal', done: 'Deal deleted' }
}

export function deleteActivityQuestion(type: ActivityType): DeleteQuestion {
  const name = activityTypeName(type).toLowerCase()
  return { title: `Delete this ${name}?`, body: [CANT_UNDO], confirm: 'Delete activity', done: 'Activity deleted' }
}

export type DeleteTarget =
  | { kind: 'organization'; name: string; impact: OrganizationImpact | undefined }
  | { kind: 'contact'; name: string; impact: ContactImpact | undefined }
  | { kind: 'deal'; name: string; impact: DealImpact | undefined }

const LOADING: Record<DeleteTarget['kind'], Omit<DeleteQuestion, 'title' | 'body'>> = {
  organization: { confirm: 'Delete organization', done: 'Organization deleted' },
  contact: { confirm: 'Delete contact', done: 'Contact deleted' },
  deal: { confirm: 'Delete deal', done: 'Deal deleted' },
}

/** The question for a record. Its body is null while the counts are still loading. */
export function deleteQuestion(target: DeleteTarget): DeleteQuestion {
  if (target.kind === 'organization' && target.impact) return deleteOrganizationQuestion(target.name, target.impact)
  if (target.kind === 'contact' && target.impact) return deleteContactQuestion(target.name, target.impact)
  if (target.kind === 'deal' && target.impact) return deleteDealQuestion(target.name, target.impact)
  return { title: `Delete ${target.name}?`, body: null, ...LOADING[target.kind] }
}
