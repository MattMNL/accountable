import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Trans } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { ApiError } from '../../api/client'
import type { ContactDetail } from '../../api/types'
import { AddedBy } from '../../components/AddedBy'
import { BackToList } from '../../components/BackToList'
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
import { useText } from '../../lib/language'
import { useRecordId } from '../../lib/useRecordId'
import { LogActivityLink } from '../activities/LogActivityForm'
import { useEarlyTimeline } from '../activities/api'
import { Timeline } from '../activities/Timeline'
import { DealForm } from '../deals/DealForm'
import { useDeleteRecord } from '../shared/useDeleteRecord'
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
  return <ContactRecord contact={contact.data} />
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
                        <span>
                          <Trans i18nKey="records.closes" components={{ date: <DateText value={deal.close_date} isInSentence /> }} />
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
