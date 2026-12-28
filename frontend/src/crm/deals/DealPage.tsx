import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError } from '../../api/client'
import { AddedBy } from '../../components/AddedBy'
import { BackToList } from '../../components/BackToList'
import { Button } from '../../components/Button'
import { DateText } from '../../components/DateText'
import layout from '../../components/Layout.module.css'
import { LoadProblem } from '../../components/LoadProblem'
import { Money } from '../../components/Money'
import { PageHeader } from '../../components/PageHeader'
import { Panel } from '../../components/Panel'
import { LatePill } from '../../components/Pill'
import { RecordNotFound } from '../../components/RecordNotFound'
import { SkeletonLines } from '../../components/Skeleton'
import { formatPercent } from '../../lib/format'
import { useText } from '../../lib/language'
import { useRecordId } from '../../lib/useRecordId'
import { useEarlyTimeline } from '../activities/api'
import { LogActivityLink } from '../activities/LogActivityForm'
import { Timeline } from '../activities/Timeline'
import type { Deal } from '../api/types'
import { StageLabel } from '../components/StageMarker'
import { stageName } from '../lib/meta'
import { useDeleteRecord } from '../lib/useDeleteRecord'
import { useDeal } from './api'
import { DealForm } from './DealForm'
import styles from './Deals.module.css'
import { StageControl } from './StageControl'

export function DealPage() {
  const t = useText()
  const id = useRecordId()
  const deal = useDeal(id)
  useEarlyTimeline('deal', id)
  if (id === null || (deal.error instanceof ApiError && deal.error.status === 404)) {
    return <RecordNotFound kind="deal" />
  }
  if (deal.isError) return <LoadProblem what="deal" error={deal.error} />
  if (!deal.data) {
    return (
      <>
        <PageHeader title={t('pages.deal')} back={<BackToList kind="deal" />} />
        <SkeletonLines lines={6} label={t('loading.deal')} />
      </>
    )
  }
  // The key gives each record its own page, so a form left open can't be saved on the next one (TBL-6).
  return <DealRecord key={deal.data.id} deal={deal.data} />
}

function DealRecord({ deal }: { deal: Deal }) {
  const t = useText()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const remove = useDeleteRecord('deal', () => navigate('/deals'))

  return (
    <>
      <PageHeader
        title={deal.name}
        back={<BackToList kind="deal" />}
        facts={
          <span className={layout.facts}>
            <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
            <Money value={deal.value} className={layout.dot} />
            <StageLabel stage={deal.stage} />
            {deal.is_late ? <LatePill /> : null}
          </span>
        }
        actions={
          <>
            <Button icon={<Pencil size={16} aria-hidden="true" />} onClick={() => setEditing(true)}>
              {t('actions.edit')}
            </Button>
            <Button variant="secondaryDanger" icon={<Trash2 size={16} aria-hidden="true" />} onClick={() => remove.ask(deal)}>
              {t('actions.delete')}
            </Button>
            <LogActivityLink />
          </>
        }
      />
      <StageControl deal={deal} />
      <div className={layout.record}>
        <div className={layout.side}>
          <Panel title={t('records.details')}>
            <dl className={layout.details}>
              <dt>{t('fields.value')}</dt>
              <dd>
                <Money value={deal.value} />
              </dd>
              <dt>{t('fields.probability')}</dt>
              <dd>
                <span className="mono">{formatPercent(deal.probability)}</span>{' '}
                <span className={styles.byHand}>
                  {deal.probability_by_hand ? t('deals.setByHand') : t('deals.usualFor', { stage: stageName(deal.stage) })}
                </span>
              </dd>
              <dt>{t('fields.close_date')}</dt>
              <dd className={layout.facts}>
                <DateText value={deal.close_date} />
                {deal.is_late ? <LatePill /> : null}
              </dd>
              <dt>{t('fields.organization')}</dt>
              <dd>
                <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
              </dd>
              <dt>{t('fields.main_contact')}</dt>
              <dd>
                {deal.main_contact_id ? (
                  <Link to={`/contacts/${deal.main_contact_id}`}>{deal.main_contact_name}</Link>
                ) : (
                  <span className={layout.none}>{t('fields.none')}</span>
                )}
              </dd>
              <AddedBy record={deal} />
            </dl>
          </Panel>
        </div>
        <div className={layout.main}>
          <Timeline kind="deal" id={deal.id} logOn={{ deal_id: deal.id }} />
        </div>
      </div>
      <DealForm open={editing} onOpenChange={setEditing} deal={deal} />
      {remove.dialog}
    </>
  )
}
