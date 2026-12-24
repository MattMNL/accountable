import { Plus } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import type { Deal, StageId } from '../../api/types'
import { Button } from '../../components/Button'
import { LoadProblem } from '../../components/LoadProblem'
import { Money } from '../../components/Money'
import { PageHeader } from '../../components/PageHeader'
import { Loading, SkeletonBlock } from '../../components/Skeleton'
import { cx } from '../../lib/cx'
import { formatNumber } from '../../lib/format'
import { useText } from '../../lib/language'
import { STAGE_IDS } from '../../lib/meta'
import { useScreen } from '../../lib/screen'
import { DealForm } from '../deals/DealForm'
import type { DealDefaults } from '../deals/schema'
import { useDeleteRecord } from '../shared/useDeleteRecord'
import { useBoardData, usePipeline } from './api'
import { Board } from './Board'
import styles from './Pipeline.module.css'
import { StageBoard } from './StageBoard'
import type { PageActions } from './types'

const ADD_ICON = <Plus size={16} aria-hidden="true" />

/** The pipeline (PIPE-1 to PIPE-8): the open deals and those closed in the last 30 days, as a
 * board of six columns, or one stage at a time on a phone, with the open deals' totals in the
 * header. The forms sit outside the part that changes with the screen (GEN-7). */
export function PipelinePage() {
  const t = useText()
  const isPhone = useScreen() === 'phone'
  const pipeline = usePipeline()
  const data = useBoardData() ?? pipeline.data
  const navigate = useNavigate()
  const remove = useDeleteRecord('deal')
  const [adding, setAdding] = useState<{ open: boolean; defaults: DealDefaults }>({ open: false, defaults: {} })
  const [editing, setEditing] = useState<{ open: boolean; deal?: Deal }>({ open: false })

  const onAdd = useCallback((stage: StageId) => setAdding({ open: true, defaults: { stage } }), [])
  const { ask } = remove
  const actions = useMemo<PageActions>(
    () => ({
      open: (deal) => navigate(`/deals/${deal.id}`),
      edit: (deal) => setEditing({ open: true, deal }),
      remove: (deal) => ask({ id: deal.id, name: deal.name }),
    }),
    [navigate, ask],
  )

  const totals = data?.totals
  return (
    <div className={styles.page}>
      <PageHeader
        title={t('pages.pipeline')}
        accent={t('board.about')}
        actions={
          <>
            {totals ? (
              <dl className={styles.figures}>
                <div>
                  <dt>{t('fields.open_value')}</dt>
                  <dd>
                    <Money value={totals.value} />
                  </dd>
                </div>
                <div>
                  <dt>{t('fields.open_deals')}</dt>
                  <dd className="mono">{formatNumber(totals.count)}</dd>
                </div>
                <div>
                  <dt>{t('fields.expected')}</dt>
                  <dd>
                    <Money value={totals.expected} />
                  </dd>
                </div>
              </dl>
            ) : null}
            {/* A phone's stage has its own. */}
            {isPhone ? null : (
              <Button variant="primary" icon={ADD_ICON} className={styles.addDeal} onClick={() => setAdding({ open: true, defaults: {} })}>
                {t('actions.addDeal')}
              </Button>
            )}
          </>
        }
      />
      {pipeline.isError ? (
        <LoadProblem what="pipeline" error={pipeline.error} />
      ) : !data ? (
        <BoardSkeleton stages={isPhone ? STAGE_IDS.slice(0, 1) : STAGE_IDS} />
      ) : isPhone ? (
        <StageBoard pipeline={data} actions={actions} onAdd={onAdd} />
      ) : (
        <Board pipeline={data} actions={actions} onAdd={onAdd} />
      )}
      <DealForm open={adding.open} onOpenChange={(open) => setAdding((current) => ({ ...current, open }))} defaults={adding.defaults} />
      <DealForm open={editing.open} onOpenChange={(open) => setEditing((current) => ({ ...current, open }))} deal={editing.deal} />
      {remove.dialog}
    </div>
  )
}

function BoardSkeleton({ stages }: { stages: readonly StageId[] }) {
  const t = useText()
  return (
    <Loading label={t('loading.pipeline')}>
      <div className={styles.board}>
        {stages.map((stage) => (
          <div key={stage} className={cx(styles.column, styles[stage])}>
            <div className={styles.head}>
              <SkeletonBlock width="60%" height={20} />
            </div>
            <div className={styles.cards}>
              {[0, 1, 2].map((card) => (
                <SkeletonBlock key={card} height={132} radius={10} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </Loading>
  )
}
