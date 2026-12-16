// Follow-ups marked done on the dashboard stay in its list, struck through, until the dashboard
// is next opened, and the figures change at once (Decision 8, detail 12). The server leaves a
// done follow-up out of its reply, so the page keeps the ones it marked here.

import type { FollowUp } from '../../api/types'

export type Mark = {
  item: FollowUp
  done: boolean
  /** The follow-up shown just above it when it was marked, so it keeps its place. */
  after: number | null
}

export type Marks = ReadonlyMap<number, Mark>

/** Where a follow-up goes by its date: before the first one due later. */
function spotByDate(list: FollowUp[], item: FollowUp): number {
  const at = list.findIndex((other) => other.follow_up_on > item.follow_up_on)
  return at === -1 ? list.length : at
}

/** The server's follow-ups, with the ones marked here kept in their places and shown as marked. */
export function followUpList(server: FollowUp[], marks: Marks): FollowUp[] {
  const list = [...server]
  const present = new Set(server.map((item) => item.id))
  for (const [id, mark] of marks) {
    if (present.has(id)) continue
    const anchor = mark.after === null ? -1 : list.findIndex((other) => other.id === mark.after)
    const at = mark.after === null ? 0 : anchor >= 0 ? anchor + 1 : spotByDate(list, mark.item)
    list.splice(at, 0, mark.item)
    present.add(id)
  }
  return list.map((item) => {
    const mark = marks.get(item.id)
    return mark && mark.done !== item.done ? { ...item, done: mark.done } : item
  })
}

export type FollowUpCounts = { overdue: number; due: number }

/** The server's counts, changed at once for the follow-ups marked here that it hasn't seen yet. */
export function followUpCounts(counts: FollowUpCounts, server: FollowUp[], marks: Marks): FollowUpCounts {
  let { overdue, due } = counts
  const counted = new Set(server.map((item) => item.id))
  for (const [id, mark] of marks) {
    const change = counted.has(id) && mark.done ? -1 : !counted.has(id) && !mark.done ? 1 : 0
    if (mark.item.is_overdue) overdue += change
    else due += change
  }
  return { overdue, due }
}

/** The marks after marking `item` done, or not done. */
export function withMark(marks: Marks, shown: FollowUp[], item: FollowUp, done: boolean): Map<number, Mark> {
  const next = new Map(marks)
  const kept = marks.get(item.id)
  const at = shown.findIndex((other) => other.id === item.id)
  next.set(item.id, { item: kept?.item ?? { ...item, done: false }, done, after: kept ? kept.after : at > 0 ? shown[at - 1]!.id : null })
  return next
}
