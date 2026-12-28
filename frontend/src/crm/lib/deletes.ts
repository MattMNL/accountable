// The words of the CRM's delete dialogs (DEL-1), in the chosen language. A line with a count of zero is left out.
import type { DeleteQuestion } from '../../components/ConfirmDelete'
import { formatCount } from '../../lib/format'
import { t } from '../../lib/language'
import type { ActivityType, ContactImpact, CrmKind, DealImpact, OrganizationImpact } from '../api/types'

/** The button and the message afterwards, the same whatever the counts are. */
function words(kind: CrmKind, name: string) {
  return { title: t('delete.title', { name }), confirm: t(`delete.${kind}.confirm`), done: t(`delete.${kind}.done`) }
}

export function deleteOrganizationQuestion(name: string, impact: OrganizationImpact): DeleteQuestion {
  const body: string[] = []
  if (impact.deals > 0) {
    body.push(
      impact.activities > 0
        ? t('delete.organization.dealsAndActivities', {
            count: impact.deals,
            deals: formatCount(impact.deals, 'deal'),
            activities: formatCount(impact.activities, 'activity'),
          })
        : t('delete.organization.deals', { count: impact.deals }),
    )
  }
  if (impact.contacts > 0) body.push(t('delete.organization.contacts', { count: impact.contacts }))
  return { ...words('organization', name), body: [...body, t('delete.cantUndo')] }
}

export function deleteContactQuestion(name: string, impact: ContactImpact): DeleteQuestion {
  const body: string[] = []
  if (impact.activities > 0) body.push(t('delete.contact.activities', { count: impact.activities }))
  if (impact.deals > 0) body.push(t('delete.contact.deals', { count: impact.deals }))
  return { ...words('contact', name), body: [...body, t('delete.cantUndo')] }
}

export function deleteDealQuestion(name: string, impact: DealImpact): DeleteQuestion {
  const body: string[] = []
  if (impact.activities > 0) body.push(t('delete.deal.activities', { count: impact.activities }))
  return { ...words('deal', name), body: [...body, t('delete.cantUndo')] }
}

export function deleteActivityQuestion(type: ActivityType): DeleteQuestion {
  return {
    title: t(`delete.activity.${type}`),
    body: [t('delete.cantUndo')],
    confirm: t('delete.activity.confirm'),
    done: t('delete.activity.done'),
  }
}

export type DeleteTarget =
  | { kind: 'organization'; name: string; impact: OrganizationImpact | undefined }
  | { kind: 'contact'; name: string; impact: ContactImpact | undefined }
  | { kind: 'deal'; name: string; impact: DealImpact | undefined }

/** The question for a record. Its body is null while the counts are still loading. */
export function deleteQuestion(target: DeleteTarget): DeleteQuestion {
  if (target.kind === 'organization' && target.impact) return deleteOrganizationQuestion(target.name, target.impact)
  if (target.kind === 'contact' && target.impact) return deleteContactQuestion(target.name, target.impact)
  if (target.kind === 'deal' && target.impact) return deleteDealQuestion(target.name, target.impact)
  return { ...words(target.kind, target.name), body: null }
}
