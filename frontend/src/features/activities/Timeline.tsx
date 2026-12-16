import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { RecordKind, TimelineEntry as Entry } from '../../api/types'
import { Button } from '../../components/Button'
import { ConfirmDelete } from '../../components/ConfirmDelete'
import { EmptyState } from '../../components/EmptyState'
import { LoadProblem } from '../../components/LoadProblem'
import { Panel } from '../../components/Panel'
import { SkeletonLines } from '../../components/Skeleton'
import { useToast } from '../../components/Toasts'
import { deleteActivityQuestion } from '../../lib/deletes'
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
  const timeline = useTimeline(kind, id)
  const client = useQueryClient()
  const toast = useToast()
  const setDone = useSetDone()
  const [editing, setEditing] = useState<Entry | null>(null)
  const [deleting, setDeleting] = useState<Entry | null>(null)
  const entries = timeline.data?.pages.flatMap((page) => page.entries) ?? []

  return (
    <Panel title="Timeline">
      {logOn ? <LogActivityForm logOn={logOn} /> : null}
      {timeline.isPending ? (
        <SkeletonLines lines={4} label="Loading the timeline" />
      ) : timeline.isError ? (
        <LoadProblem what="timeline" error={timeline.error} />
      ) : entries.length === 0 ? (
        <EmptyState message="Nothing logged yet." compact />
      ) : (
        <ol className={styles.list} aria-label="Timeline entries">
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
            Show more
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
            toast('Activity deleted')
          }}
        />
      ) : null}
    </Panel>
  )
}
