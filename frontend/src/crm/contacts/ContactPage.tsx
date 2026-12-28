import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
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
import { useText } from '../../lib/language'
import { useRecordId } from '../../lib/useRecordId'
import { useEarlyTimeline } from '../activities/api'
import { LogActivityLink } from '../activities/LogActivityForm'
import { Timeline } from '../activities/Timeline'
import type { ContactDetail } from '../api/types'
import { StatusPill } from '../components/RecordPills'
import { StageLabel } from '../components/StageMarker'
import { ClosingDate } from '../deals/ClosingDate'
import { DealForm } from '../deals/DealForm'
import { useDeleteRecord } from '../lib/useDeleteRecord'
import { useContact } from './api'
import { ContactForm } from './ContactForm'

export function ContactPage() {
  const t = useText()
  const id = useRecordId()
  const contact = useContact(id)
  useEarlyTimeline('contact', id)
  if (id === null || (contact.error instanceof ApiError && contact.error.status === 404)) {
    return <RecordNotFound kind="contact" />
  }
  if (contact.isError) return <LoadProblem what="contact" error={contact.error} />
  if (!contact.data) {
    return (
      <>
        <PageHeader title={t('pages.contact')} back={<BackToList kind="contact" />} />
        <SkeletonLines lines={6} label={t('loading.contact')} />
      </>
    )
  }
  // The key gives each record its own page, so a form left open can't be saved on the next one (TBL-6).
  return <ContactRecord key={contact.data.id} contact={contact.data} />
}

function None() {
  const t = useText()
  return <span className={layout.none}>{t('fields.none')}</span>
}

function ContactRecord({ contact }: { contact: ContactDetail }) {
  const t = useText()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [addingDeal, setAddingDeal] = useState(false)
  const remove = useDeleteRecord('contact', () => navigate('/contacts'))

  return (
    <>
      <PageHeader
        title={contact.name}
        back={<BackToList kind="contact" />}
        facts={
          <span className={layout.facts}>
            {contact.job_title ? <span>{contact.job_title}</span> : null}
            {contact.organization_id ? (
              <Link className={contact.job_title ? layout.dot : undefined} to={`/organizations/${contact.organization_id}`}>
                {contact.organization_name}
              </Link>
            ) : (
              <span className={contact.job_title ? layout.dot : undefined}>{t('records.noOrganization')}</span>
            )}
            <StatusPill status={contact.status} />
          </span>
        }
        actions={
          <>
            <Button icon={<Pencil size={16} aria-hidden="true" />} onClick={() => setEditing(true)}>
              {t('actions.edit')}
            </Button>
            <Button variant="secondaryDanger" icon={<Trash2 size={16} aria-hidden="true" />} onClick={() => remove.ask(contact)}>
              {t('actions.delete')}
            </Button>
            <LogActivityLink />
          </>
        }
      />
      <div className={layout.record}>
        <div className={layout.side}>
          <Panel title={t('records.details')}>
            <dl className={layout.details}>
              <dt>{t('fields.email')}</dt>
              <dd>{contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : <None />}</dd>
              <dt>{t('fields.phone')}</dt>
              <dd>{contact.phone ?? <None />}</dd>
              <dt>{t('fields.job_title')}</dt>
              <dd>{contact.job_title ?? <None />}</dd>
              <dt>{t('fields.organization')}</dt>
              <dd>
                {contact.organization_id ? (
                  <Link to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</Link>
                ) : (
                  <None />
                )}
              </dd>
              <dt>{t('fields.status')}</dt>
              <dd>
                <StatusPill status={contact.status} />
              </dd>
              <AddedBy record={contact} />
            </dl>
          </Panel>
          <Panel
            title={t('pages.deals')}
            count={contact.deals.length}
            action={
              contact.organization_id ? (
                <Button variant="quiet" icon={<Plus size={14} aria-hidden="true" />} onClick={() => setAddingDeal(true)}>
                  {t('actions.addDeal')}
                </Button>
              ) : undefined
            }
          >
            {contact.deals.length === 0 ? (
              <EmptyState message={t('records.notMainContact')} compact />
            ) : (
              <ul className={layout.list}>
                {contact.deals.map((deal) => (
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
