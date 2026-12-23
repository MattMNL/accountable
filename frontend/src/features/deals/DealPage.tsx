import { ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ApiError } from '../../api/client'
import type { Deal } from '../../api/types'
import { AddedBy } from '../../components/AddedBy'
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
import { StageLabel } from '../../components/StageMarker'
import { formatPercent } from '../../lib/format'
import { stageName } from '../../lib/meta'
import { useRecordId } from '../../lib/useRecordId'
import { LogActivityLink } from '../activities/LogActivityForm'
import { Timeline } from '../activities/Timeline'
import { useDeleteRecord } from '../shared/useDeleteRecord'
import { useDeal } from './api'
import { DealForm } from './DealForm'
import styles from './Deals.module.css'
import { StageControl } from './StageControl'

const BACK = (
  <Link to="/deals" className={layout.back}>
    <ArrowLeft size={16} aria-hidden="true" />
    Back to Deals
  </Link>
)

export function DealPage() {
  const id = useRecordId()
  const deal = useDeal(id)
  if (id === null || (deal.error instanceof ApiError && deal.error.status === 404)) {
    return <RecordNotFound kind="deal" listTitle="Deals" listPath="/deals" />
  }
  if (deal.isError) return <LoadProblem what="deal" error={deal.error} />
  if (!deal.data) {
    return (
      <>
        <PageHeader title="Deal" back={BACK} />
        <SkeletonLines lines={6} label="Loading the deal" />
      </>
    )
  }
  return <DealRecord deal={deal.data} />
}

function DealRecord({ deal }: { deal: Deal }) {
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const remove = useDeleteRecord('deal', () => navigate('/deals'))

  return (
    <>
      <PageHeader
        title={deal.name}
        back={BACK}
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
              Edit
            </Button>
            <Button variant="secondaryDanger" icon={<Trash2 size={16} aria-hidden="true" />} onClick={() => remove.ask(deal)}>
              Delete
            </Button>
            <LogActivityLink />
          </>
        }
      />
      <StageControl deal={deal} />
      <div className={layout.record}>
        <div className={layout.side}>
          <Panel title="Details">
            <dl className={layout.details}>
              <dt>Value</dt>
              <dd>
                <Money value={deal.value} />
              </dd>
              <dt>Probability</dt>
              <dd>
                <span className="mono">{formatPercent(deal.probability)}</span>{' '}
                <span className={styles.byHand}>{deal.probability_by_hand ? 'set by hand' : `usual for ${stageName(deal.stage)}`}</span>
              </dd>
              <dt>Close date</dt>
              <dd className={layout.facts}>
                <DateText value={deal.close_date} />
                {deal.is_late ? <LatePill /> : null}
              </dd>
              <dt>Organization</dt>
              <dd>
                <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
              </dd>
              <dt>Main contact</dt>
              <dd>
                {deal.main_contact_id ? (
                  <Link to={`/contacts/${deal.main_contact_id}`}>{deal.main_contact_name}</Link>
                ) : (
                  <span className={layout.none}>None</span>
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
