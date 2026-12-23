import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError } from '../../api/client'
import type { OrganizationDetail } from '../../api/types'
import { AddedBy } from '../../components/AddedBy'
import { Button } from '../../components/Button'
import { DateText } from '../../components/DateText'
import { EmptyState } from '../../components/EmptyState'
import layout from '../../components/Layout.module.css'
import { LoadProblem } from '../../components/LoadProblem'
import { Money } from '../../components/Money'
import { PageHeader } from '../../components/PageHeader'
import { Panel } from '../../components/Panel'
import { LatePill, StatusPill } from '../../components/Pill'
import { RecordNotFound } from '../../components/RecordNotFound'
import { SkeletonLines } from '../../components/Skeleton'
import { StageLabel } from '../../components/StageMarker'
import { shortWebsite } from '../../lib/paths'
import { useRecordId } from '../../lib/useRecordId'
import { Timeline } from '../activities/Timeline'
import { ContactForm } from '../contacts/ContactForm'
import { DealForm } from '../deals/DealForm'
import { useDeleteRecord } from '../shared/useDeleteRecord'
import { useOrganization } from './api'
import { OrganizationForm } from './OrganizationForm'

const BACK = (
  <Link to="/organizations" className={layout.back}>
    <ArrowLeft size={16} aria-hidden="true" />
    Back to Organizations
  </Link>
)

export function OrganizationPage() {
  const id = useRecordId()
  const organization = useOrganization(id)
  if (id === null || (organization.error instanceof ApiError && organization.error.status === 404)) {
    return <RecordNotFound kind="organization" listTitle="Organizations" listPath="/organizations" />
  }
  if (organization.isError) return <LoadProblem what="organization" error={organization.error} />
  if (!organization.data) {
    return (
      <>
        <PageHeader title="Organization" back={BACK} />
        <SkeletonLines lines={6} label="Loading the organization" />
      </>
    )
  }
  return <OrganizationRecord organization={organization.data} />
}

function OrganizationRecord({ organization }: { organization: OrganizationDetail }) {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState<'contact' | 'deal' | null>(null)
  const remove = useDeleteRecord('organization', () => navigate('/organizations'))

  return (
    <>
      <PageHeader
        title={organization.name}
        back={BACK}
        facts={
          <span className={layout.facts}>
            <span>{organization.industry ?? 'No industry'}</span>
            {organization.website ? (
              <a className={layout.dot} href={organization.website} target="_blank" rel="noreferrer">
                {shortWebsite(organization.website)}
              </a>
            ) : null}
          </span>
        }
        actions={
          <>
            <Button icon={<Pencil size={16} aria-hidden="true" />} onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button variant="secondaryDanger" icon={<Trash2 size={16} aria-hidden="true" />} onClick={() => remove.ask(organization)}>
              Delete
            </Button>
          </>
        }
      />
      <div className={layout.record}>
        <div className={layout.side}>
          <Panel title="Details">
            <dl className={layout.details}>
              <dt>Website</dt>
              <dd>
                {organization.website ? (
                  <a href={organization.website} target="_blank" rel="noreferrer">
                    {shortWebsite(organization.website)}
                  </a>
                ) : (
                  <span className={layout.none}>None</span>
                )}
              </dd>
              <dt>Industry</dt>
              <dd>{organization.industry ?? <span className={layout.none}>None</span>}</dd>
              <dt>Open deals</dt>
              <dd>
                <span className="mono">{organization.open_deal_count}</span>, worth <Money value={organization.open_value} />
              </dd>
              <dt>Notes</dt>
              <dd className={layout.notes}>{organization.notes ?? <span className={layout.none}>None</span>}</dd>
              <AddedBy record={organization} />
            </dl>
          </Panel>
          <Panel
            title="Contacts"
            count={organization.contacts.length}
            action={
              <Button variant="quiet" icon={<Plus size={14} aria-hidden="true" />} onClick={() => setAdding('contact')}>
                Add contact
              </Button>
            }
          >
            {organization.contacts.length === 0 ? (
              <EmptyState message="No contacts yet." compact />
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
            title="Deals"
            count={organization.deals.length}
            action={
              <Button variant="quiet" icon={<Plus size={14} aria-hidden="true" />} onClick={() => setAdding('deal')}>
                Add deal
              </Button>
            }
          >
            {organization.deals.length === 0 ? (
              <EmptyState message="No deals yet." compact />
            ) : (
              <ul className={layout.list}>
                {organization.deals.map((deal) => (
                  <li key={deal.id}>
                    <div className={layout.listMain}>
                      <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
                      <div className={layout.listSub}>
                        <StageLabel stage={deal.stage} />
                        <span>
                          Closes <DateText value={deal.close_date} isInSentence />
                        </span>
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
