import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError } from '../../api/client'
import type { ContactDetail } from '../../api/types'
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
import { useRecordId } from '../../lib/useRecordId'
import { LogActivityLink } from '../activities/LogActivityForm'
import { Timeline } from '../activities/Timeline'
import { DealForm } from '../deals/DealForm'
import { useDeleteRecord } from '../shared/useDeleteRecord'
import { useContact } from './api'
import { ContactForm } from './ContactForm'

const BACK = (
  <Link to="/contacts" className={layout.back}>
    <ArrowLeft size={16} aria-hidden="true" />
    Back to Contacts
  </Link>
)

export function ContactPage() {
  const id = useRecordId()
  const contact = useContact(id)
  if (id === null || (contact.error instanceof ApiError && contact.error.status === 404)) {
    return <RecordNotFound kind="contact" listTitle="Contacts" listPath="/contacts" />
  }
  if (contact.isError) return <LoadProblem what="contact" error={contact.error} />
  if (!contact.data) {
    return (
      <>
        <PageHeader title="Contact" back={BACK} />
        <SkeletonLines lines={6} label="Loading the contact" />
      </>
    )
  }
  return <ContactRecord contact={contact.data} />
}

function None() {
  return <span className={layout.none}>None</span>
}

function ContactRecord({ contact }: { contact: ContactDetail }) {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [addingDeal, setAddingDeal] = useState(false)
  const remove = useDeleteRecord('contact', () => navigate('/contacts'))

  return (
    <>
      <PageHeader
        title={contact.name}
        back={BACK}
        facts={
          <span className={layout.facts}>
            {contact.job_title ? <span>{contact.job_title}</span> : null}
            {contact.organization_id ? (
              <Link className={contact.job_title ? layout.dot : undefined} to={`/organizations/${contact.organization_id}`}>
                {contact.organization_name}
              </Link>
            ) : (
              <span className={contact.job_title ? layout.dot : undefined}>No organization</span>
            )}
            <StatusPill status={contact.status} />
          </span>
        }
        actions={
          <>
            <Button icon={<Pencil size={16} aria-hidden="true" />} onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button variant="secondaryDanger" icon={<Trash2 size={16} aria-hidden="true" />} onClick={() => remove.ask(contact)}>
              Delete
            </Button>
            <LogActivityLink />
          </>
        }
      />
      <div className={layout.record}>
        <div className={layout.side}>
          <Panel title="Details">
            <dl className={layout.details}>
              <dt>Email</dt>
              <dd>{contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : <None />}</dd>
              <dt>Phone</dt>
              <dd>{contact.phone ?? <None />}</dd>
              <dt>Job title</dt>
              <dd>{contact.job_title ?? <None />}</dd>
              <dt>Organization</dt>
              <dd>
                {contact.organization_id ? (
                  <Link to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</Link>
                ) : (
                  <None />
                )}
              </dd>
              <dt>Status</dt>
              <dd>
                <StatusPill status={contact.status} />
              </dd>
              <AddedBy record={contact} />
            </dl>
          </Panel>
          <Panel
            title="Deals"
            count={contact.deals.length}
            action={
              contact.organization_id ? (
                <Button variant="quiet" icon={<Plus size={14} aria-hidden="true" />} onClick={() => setAddingDeal(true)}>
                  Add deal
                </Button>
              ) : undefined
            }
          >
            {contact.deals.length === 0 ? (
              <EmptyState message="Not the main contact of any deal." compact />
            ) : (
              <ul className={layout.list}>
                {contact.deals.map((deal) => (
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
          <Timeline kind="contact" id={contact.id} logOn={{ contact_id: contact.id }} />
        </div>
      </div>
      <ContactForm open={editing} onOpenChange={setEditing} contact={contact} />
      {contact.organization_id ? (
        <DealForm
          open={addingDeal}
          onOpenChange={setAddingDeal}
          defaults={{ organization_id: contact.organization_id, main_contact_id: contact.id }}
        />
      ) : null}
      {remove.dialog}
    </>
  )
}
