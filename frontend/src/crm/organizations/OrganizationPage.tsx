import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Trans } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { ApiError } from '../../api/client'
import { AddedBy } from '../../components/AddedBy'
import { BackToList } from '../../components/BackToList'
import { Button } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import layout from '../../components/Layout.module.css'
import { LoadProblem } from '../../components/LoadProblem'
import { Money } from '../../components/Money'
import { PageHeader } from '../../components/PageHeader'
import { Panel } from '../../components/Panel'
import { LatePill } from '../../components/Pill'
import { RecordNotFound } from '../../components/RecordNotFound'
import { SkeletonLines } from '../../components/Skeleton'
import { WebsiteLink } from '../../components/WebsiteLink'
import { useText } from '../../lib/language'
import { useRecordId } from '../../lib/useRecordId'
import { useEarlyTimeline } from '../activities/api'
import { Timeline } from '../activities/Timeline'
import type { OrganizationDetail } from '../api/types'
import { StatusPill } from '../components/RecordPills'
import { StageLabel } from '../components/StageMarker'
import { ContactForm } from '../contacts/ContactForm'
import { ClosingDate } from '../deals/ClosingDate'
import { DealForm } from '../deals/DealForm'
import { industryName } from '../lib/meta'
import { useDeleteRecord } from '../lib/useDeleteRecord'
import { useOrganization } from './api'
import { OrganizationForm } from './OrganizationForm'

export function OrganizationPage() {
  const t = useText()
  const id = useRecordId()
  const organization = useOrganization(id)
  useEarlyTimeline('organization', id)
  if (id === null || (organization.error instanceof ApiError && organization.error.status === 404)) {
    return <RecordNotFound kind="organization" />
  }
  if (organization.isError) return <LoadProblem what="organization" error={organization.error} />
  if (!organization.data) {
    return (
      <>
        <PageHeader title={t('pages.organization')} back={<BackToList kind="organization" />} />
        <SkeletonLines lines={6} label={t('loading.organization')} />
      </>
    )
  }
  // The key gives each record its own page, so a form left open can't be saved on the next one (TBL-6).
  return <OrganizationRecord key={organization.data.id} organization={organization.data} />
}

function OrganizationRecord({ organization }: { organization: OrganizationDetail }) {
  const t = useText()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState<'contact' | 'deal' | null>(null)
  const remove = useDeleteRecord('organization', () => navigate('/organizations'))

  return (
    <>
      <PageHeader
        title={organization.name}
        back={<BackToList kind="organization" />}
        facts={
          <span className={layout.facts}>
            <span>{organization.industry ? industryName(organization.industry) : t('records.noIndustry')}</span>
            {organization.website ? <WebsiteLink url={organization.website} className={layout.dot} /> : null}
          </span>
        }
        actions={
          <>
            <Button icon={<Pencil size={16} aria-hidden="true" />} onClick={() => setEditing(true)}>
              {t('actions.edit')}
            </Button>
            <Button variant="secondaryDanger" icon={<Trash2 size={16} aria-hidden="true" />} onClick={() => remove.ask(organization)}>
              {t('actions.delete')}
            </Button>
          </>
        }
      />
      <div className={layout.record}>
        <div className={layout.side}>
          <Panel title={t('records.details')}>
            <dl className={layout.details}>
              <dt>{t('fields.website')}</dt>
              <dd>
                {organization.website ? (
                  <WebsiteLink url={organization.website} />
                ) : (
                  <span className={layout.none}>{t('fields.none')}</span>
                )}
              </dd>
              <dt>{t('fields.industry')}</dt>
              <dd>
                {organization.industry ? industryName(organization.industry) : <span className={layout.none}>{t('fields.none')}</span>}
              </dd>
              <dt>{t('fields.open_deals')}</dt>
              <dd>
                <Trans
                  i18nKey="records.openDealsWorth"
                  values={{ deals: organization.open_deal_count }}
                  components={{ number: <span className="mono" />, value: <Money value={organization.open_value} /> }}
                />
              </dd>
              <dt>{t('fields.notes')}</dt>
              <dd className={layout.notes}>{organization.notes ?? <span className={layout.none}>{t('fields.none')}</span>}</dd>
              <AddedBy record={organization} />
            </dl>
          </Panel>
          <Panel
            title={t('pages.contacts')}
            count={organization.contacts.length}
            action={
              <Button variant="quiet" icon={<Plus size={14} aria-hidden="true" />} onClick={() => setAdding('contact')}>
                {t('actions.addContact')}
              </Button>
            }
          >
            {organization.contacts.length === 0 ? (
              <EmptyState message={t('tables.none.contact')} compact />
            ) : (
              <ul className={layout.list}>
                {organization.contacts.map((contact) => (
                  <li key={contact.id}>
                    <div className={layout.listMain}>
                      <Link to={`/contacts/${contact.id}`}>{contact.name}</Link>
                      {contact.job_title ? <div className={layout.listSub}>{contact.job_title}</div> : null}
                    </div>
                    <StatusPill status={contact.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel
            title={t('pages.deals')}
            count={organization.deals.length}
            action={
              <Button variant="quiet" icon={<Plus size={14} aria-hidden="true" />} onClick={() => setAdding('deal')}>
                {t('actions.addDeal')}
              </Button>
            }
          >
            {organization.deals.length === 0 ? (
              <EmptyState message={t('tables.none.deal')} compact />
            ) : (
              <ul className={layout.list}>
                {organization.deals.map((deal) => (
                  <li key={deal.id}>
                    <div className={layout.listMain}>
                      <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
                      <div className={layout.listSub}>
                        <StageLabel stage={deal.stage} />
                        <ClosingDate deal={deal} />
                        {deal.is_late ? <LatePill /> : null}
                      </div>
                    </div>
                    <Money value={deal.value} className={layout.listEnd} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <div className={layout.main}>
          <Timeline kind="organization" id={organization.id} />
        </div>
      </div>
      <OrganizationForm open={editing} onOpenChange={setEditing} organization={organization} />
      <ContactForm
        open={adding === 'contact'}
        onOpenChange={(open) => !open && setAdding(null)}
        defaults={{ organization_id: organization.id }}
      />
      <DealForm
        open={adding === 'deal'}
        onOpenChange={(open) => !open && setAdding(null)}
        defaults={{ organization_id: organization.id }}
      />
      {remove.dialog}
    </>
  )
}
