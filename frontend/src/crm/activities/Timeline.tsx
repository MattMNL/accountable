import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '../../components/Button'
import { ConfirmDelete } from '../../components/ConfirmDelete'
import { EmptyState } from '../../components/EmptyState'
import { LoadProblem } from '../../components/LoadProblem'
import { Panel } from '../../components/Panel'
import { SkeletonLines } from '../../components/Skeleton'
import { useToast } from '../../components/Toasts'
import { useText } from '../../lib/language'
import type { RecordKind } from '../../lib/paths'
import type { TimelineEntry as Entry } from '../api/types'
import { deleteActivityQuestion } from '../lib/deletes'
import styles from './Activity.module.css'
import { ActivityDialog } from './ActivityDialog'
import { deleteActivity, useSetDone, useTimeline, type LogOn } from './api'
import { LogActivityForm } from './LogActivityForm'
import { TimelineEntry } from './TimelineEntry'

type Props = {
  kind: RecordKind
  id: number
  /** Where a new activity is logged. An organization's timeline has no form. */
  logOn?: LogOn
}

/** A record's timeline, newest first, 50 at a time (TL-1 to TL-4). */
export function Timeline({ kind, id, logOn }: Props) {
  const t = useText()
  const timeline = useTimeline(kind, id)
  const client = useQueryClient()
  const toast = useToast()
  const setDone = useSetDone()
  const [editing, setEditing] = useState<Entry | null>(null)
  const [deleting, setDeleting] = useState<Entry | null>(null)
  const entries = timeline.data?.pages.flatMap((page) => page.entries) ?? []

  return (
    <Panel title={t('timeline.title')}>
      {logOn ? <LogActivityForm logOn={logOn} /> : null}
      {timeline.isPending ? (
        <SkeletonLines lines={4} label={t('loading.timeline')} />
      ) : timeline.isError ? (
        <LoadProblem what="timeline" error={timeline.error} />
      ) : entries.length === 0 ? (
        <EmptyState message={t('timeline.nothing')} compact />
      ) : (
        <ol className={styles.list} aria-label={t('timeline.entries')}>
          {entries.map((entry) => (
            <TimelineEntry
              key={entry.key}
              entry={entry}
              showRecord={!(entry.record.kind === kind && entry.record.id === id)}
              onEdit={setEditing}
              onDelete={setDeleting}
              onDone={(e, done) => setDone.mutate({ id: e.id, done })}
            />
          ))}
        </ol>
      )}
      {timeline.hasNextPage ? (
        <div className={styles.more}>
          <Button variant="subtle" onClick={() => void timeline.fetchNextPage()} disabled={timeline.isFetchingNextPage}>
            {t('actions.showMore')}
          </Button>
        </div>
      ) : null}
      <ActivityDialog entry={editing} onOpenChange={(open) => !open && setEditing(null)} />
      {deleting?.type ? (
        <ConfirmDelete
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          question={deleteActivityQuestion(deleting.type)}
          onConfirm={async () => {
            await deleteActivity(client, deleting.id)
            toast(t('delete.activity.done'))
          }}
        />
      ) : null}
    </Panel>
  )
}
