import {
  closestCorners,
  defaultDropAnimation,
  defaultDropAnimationSideEffects,
  DndContext,
  DragOverlay,
  KeyboardCode,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Active,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DropAnimation,
  type KeyboardCoordinateGetter,
  type Over,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react'
import type { Deal, Pipeline, PipelineColumn, StageId } from '../../api/types'
import { useToast } from '../../components/Toasts'
import { STAGE_IDS, stageName } from '../../lib/meta'
import { useRouteLinks } from '../../lib/useRouteLinks'
import { useMoveDeal } from './api'
import { cancelled, dropped, INSTRUCTIONS, movedOver, pickedUp, type Spot } from './announcements'
import { Column, columnId } from './Column'
import { DealCard } from './DealCard'
import { columnOf, layoutOf, moveInLayout, type Layout, type Place } from './moves'
import styles from './Pipeline.module.css'
import type { CardActions } from './types'

type Props = {
  pipeline: Pipeline
  actions: Omit<CardActions, 'moveTo'>
  onAdd: (stage: StageId) => void
}

/** A drag in progress: the cards in each column as the board shows them, where the card started,
 * and where it would land. */
export type Drag = {
  id: number
  name: string
  layout: Layout
  origin: Place
  originCount: number
  spot: Place
  /** The last place a screen reader heard, so the same place isn't read twice. */
  announced: string
  byKeyboard: boolean
}

const COLUMN_PREFIX = 'column:'

function stageOfColumn(id: UniqueIdentifier): StageId | null {
  return typeof id === 'string' && id.startsWith(COLUMN_PREFIX) ? (id.slice(COLUMN_PREFIX.length) as StageId) : null
}

/** Where the dragged card would land with `over` under it. Over another column, the card moves
 * there at once, so that column shows the gap; within a column the cards make room as it passes. */
export function project(drag: Drag, over: Over | null, top: number | undefined): { layout: Layout; spot: Place } {
  const from = columnOf(drag.layout, drag.id)
  if (!from) return { layout: drag.layout, spot: drag.spot }
  const here = { layout: drag.layout, spot: { stage: from, index: drag.layout[from].indexOf(drag.id) } }
  if (!over) return here
  const to = typeof over.id === 'number' ? columnOf(drag.layout, over.id) : stageOfColumn(over.id)
  if (!to) return here
  const ids = drag.layout[to]
  if (to === from) {
    return typeof over.id === 'number' ? { layout: drag.layout, spot: { stage: to, index: ids.indexOf(over.id) } } : here
  }
  let index = ids.length
  if (typeof over.id === 'number') {
    const below = top !== undefined && top > over.rect.top + over.rect.height / 2
    index = ids.indexOf(over.id) + (below ? 1 : 0)
  }
  return { layout: moveInLayout(drag.layout, drag.id, to, index), spot: { stage: to, index } }
}

const KEYS = { start: [KeyboardCode.Space], cancel: [KeyboardCode.Esc], end: [KeyboardCode.Space] }

/** dnd-kit's own drop, except that the copy gliding into place lets the pointer through to the card
 * under it, so the card can be picked up again at once (Decision 18). */
const DROP_ANIMATION: DropAnimation = {
  ...defaultDropAnimation,
  sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0' } }, className: { dragOverlay: styles.dropping } }),
}

/** The cards each column draws first: more than a tall window shows. */
export const FIRST_CARDS = 12

/** The board (PIPE-1 to PIPE-6): a column for each stage, and cards that move between and within
 * them by pointer, by keyboard and by their menu. */
export function Board({ pipeline, actions, onAdd }: Props) {
  const move = useMoveDeal()
  const toast = useToast()
  const boardRef = useRef<HTMLDivElement>(null)
  useRouteLinks(boardRef, 'a[data-board-link]', true)

  const [drag, setDragState] = useState<Drag | null>(null)
  // The handlers below run outside React's renders and need the drag as it is now. The
  // announcements run after them, so they read the last drag, which outlasts its end.
  const dragRef = useRef<Drag | null>(null)
  const lastDrag = useRef<Drag | null>(null)
  const setDrag = useCallback((next: Drag | null) => {
    dragRef.current = next
    if (next) lastDrag.current = next
    setDragState(next)
  }, [])

  // After a keyboard drop or cancel, and a move by the menu, the card's link has the focus again
  // once the card is in its column. (dnd-kit's own focus return looks for the link the drag
  // started from, which a move to another column has replaced.)
  const focusCard = useRef<{ id: number; stage: StageId } | null>(null)
  useEffect(() => {
    const target = focusCard.current
    if (target === null) return
    const link = boardRef.current?.querySelector<HTMLElement>(`[data-stage="${target.stage}"] a[data-deal="${target.id}"]`)
    if (!link) return
    focusCard.current = null
    if (document.activeElement !== link) link.focus()
  })
  const endDrag = useCallback(
    (state: Drag, place: Place) => {
      if (state.byKeyboard) focusCard.current = { id: state.id, stage: place.stage }
      setDrag(null)
    },
    [setDrag],
  )

  // A dropped card stays where it was dropped until the board's data has it there too. The
  // page passes the new data down a moment after the move changes it.
  const settling = useRef<Drag | null>(null)
  useEffect(() => {
    const state = settling.current
    if (!state) return
    settling.current = null
    endDrag(state, state.spot)
    // Only a change to the board's data ends the drop: endDrag stays the same function.
  }, [pipeline, endDrag])

  // Just after a card moves to another column, the card itself is what it's over, until the
  // column has made room for it. Otherwise it could jump back and forth between two places.
  const movedColumn = useRef(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      movedColumn.current = false
    })
    return () => cancelAnimationFrame(frame)
  }, [drag?.layout])

  // Where the last arrow key aimed the card, in the layout it aimed in. Until that layout changes, a
  // keyboard drag is over that target rather than whatever has the closest corners: an empty column
  // in a tall window has its bottom corners far below a card, so the card itself, or a card in the
  // next column, would come out closer and the column would be passed over.
  const keyboardAim = useRef<{ id: UniqueIdentifier; layout: Layout } | null>(null)

  // The board shows the cards in view at once, and draws the rest just after, in a transition that
  // gives way to anything the user does (PERF-1). The counts and totals always cover every card.
  const [allCards, setAllCards] = useState(false)
  useEffect(() => {
    startTransition(() => setAllCards(true))
  }, [])

  const byId = useMemo(
    () => new Map(pipeline.columns.flatMap((column) => column.deals.map((deal) => [deal.id, deal] as const))),
    [pipeline],
  )

  // While a card is dragged, each column the drag has changed shows the cards of the drag's
  // layout. A column the drag hasn't changed keeps its own list, so it doesn't draw at all.
  function draggedIds(column: PipelineColumn): readonly number[] | undefined {
    if (!drag) return undefined
    const ids = drag.layout[column.stage]
    return ids.length === column.deals.length && ids.every((id, index) => id === column.deals[index]?.id) ? undefined : ids
  }

  // --- Moving by the menu: the card goes to the top of the stage and keeps the focus ---------
  const moveTo = useCallback(
    async (deal: Deal, stage: StageId) => {
      focusCard.current = { id: deal.id, stage }
      const moved = await move(deal.id, { stage, index: 0 })
      if (moved) toast(`Moved ${deal.name} to ${stageName(stage)}`)
      else focusCard.current = null
    },
    [move, toast],
  )
  const cardActions = useMemo<CardActions>(() => ({ ...actions, moveTo: (deal, stage) => void moveTo(deal, stage) }), [actions, moveTo])

  // --- Dragging ---------------------------------------------------------------------------------
  const collisionDetection = useCallback<CollisionDetection>((args) => {
    const state = dragRef.current
    if (state && movedColumn.current) return [{ id: state.id }]
    const aim = keyboardAim.current
    if (state && aim?.layout === state.layout) return [{ id: aim.id }]
    const hits = closestCorners(args)
    const first = hits[0]
    const stage = first ? stageOfColumn(first.id) : null
    const ids = state && stage ? state.layout[stage] : []
    if (ids.length === 0) return hits
    // Over a column with cards, the closest of its cards is the place, not the column itself.
    return closestCorners({
      ...args,
      droppableContainers: args.droppableContainers.filter((entry) => typeof entry.id === 'number' && ids.includes(entry.id)),
    })
  }, [])

  const coordinateGetter = useCallback<KeyboardCoordinateGetter>((event, { context }) => {
    const state = dragRef.current
    const step = STEPS[event.code]
    if (!state || !step || !context.collisionRect) return undefined
    event.preventDefault()
    const target = keyboardTarget(state, step)
    const rect = target ? context.droppableRects.get(target.id) : undefined
    if (!target || !rect) return undefined
    keyboardAim.current = { id: target.id, layout: state.layout }
    if (target.edge === 'below') return { x: rect.left, y: rect.top + rect.height / 2 + 1 }
    if (target.edge === 'bottom') return { x: rect.left, y: rect.top + rect.height - context.collisionRect.height }
    return { x: rect.left, y: rect.top }
  }, [])

  const pointerOptions = useMemo(() => ({ activationConstraint: { distance: 5 } }), [])
  const keyboardOptions = useMemo(() => ({ keyboardCodes: KEYS, coordinateGetter }), [coordinateGetter])
  const sensors = useSensors(useSensor(PointerSensor, pointerOptions), useSensor(KeyboardSensor, keyboardOptions))

  function spot(state: Drag, place: Place): Spot {
    return { name: state.name, stage: place.stage, position: place.index + 1, count: state.layout[place.stage].length }
  }

  const announcements = useMemo<Announcements>(
    () => ({
      onDragStart: () => {
        const state = lastDrag.current
        return state ? pickedUp(spot(state, state.spot)) : undefined
      },
      onDragOver: () => {
        const state = lastDrag.current
        if (!state) return undefined
        const text = movedOver(spot(state, state.spot))
        if (text === state.announced) return undefined
        state.announced = text
        return text
      },
      onDragEnd: ({ over }) => {
        const state = lastDrag.current
        if (!state) return undefined
        return over ? dropped(spot(state, state.spot)) : cancelled({ ...spot(state, state.origin), count: state.originCount })
      },
      onDragCancel: () => {
        const state = lastDrag.current
        return state ? cancelled({ ...spot(state, state.origin), count: state.originCount }) : undefined
      },
    }),
    [],
  )
  const accessibility = useMemo(
    () => ({ announcements, restoreFocus: false, screenReaderInstructions: { draggable: INSTRUCTIONS } }),
    [announcements],
  )

  function onDragStart({ active, activatorEvent }: DragStartEvent) {
    const id = active.id as number
    const layout = layoutOf(pipeline)
    const stage = columnOf(layout, id)
    if (!stage) return
    const origin = { stage, index: layout[stage].indexOf(id) }
    const name = byId.get(id)?.name ?? ''
    const state: Drag = {
      id,
      name,
      layout,
      origin,
      originCount: layout[stage].length,
      spot: origin,
      announced: '',
      byKeyboard: activatorEvent instanceof KeyboardEvent,
    }
    // "Picked up" already says where the card is.
    state.announced = movedOver(spot(state, origin))
    setDrag(state)
  }

  function onDragOver({ active, over }: DragOverEvent) {
    const state = dragRef.current
    if (!state) return
    const next = project(state, over, translatedTop(active))
    if (next.layout !== state.layout) movedColumn.current = true
    setDrag({ ...state, layout: next.layout, spot: next.spot })
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const state = dragRef.current
    if (!state) return
    if (!over) {
      endDrag(state, state.origin)
      return
    }
    const { layout, spot: place } = project(state, over, translatedTop(active))
    const ended = { ...state, layout: moveInLayout(layout, state.id, place.stage, place.index), spot: place }
    if (place.stage === state.origin.stage && place.index === state.origin.index) {
      lastDrag.current = ended
      endDrag(ended, place)
      return
    }
    const result = move(state.id, place)
    if (!(result instanceof Promise)) {
      endDrag(ended, result ? place : state.origin)
      return
    }
    // The board was loading, so the move waits for that to stop. Until the board's data has the
    // card where it was dropped, the drop stays on screen.
    setDrag(ended)
    settling.current = ended
    void result.then((moved) => {
      if (moved || settling.current !== ended) return
      settling.current = null
      endDrag(ended, state.origin)
    })
  }

  function onDragCancel() {
    const state = dragRef.current
    if (state) endDrag(state, state.origin)
  }

  const lifted = drag ? byId.get(drag.id) : undefined

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      accessibility={accessibility}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
    >
      <div ref={boardRef} className={styles.board}>
        {pipeline.columns.map((column) => (
          <BoardColumn
            key={column.stage}
            column={column}
            ids={draggedIds(column)}
            byId={byId}
            highlighted={drag?.spot.stage === column.stage}
            limit={allCards ? undefined : FIRST_CARDS}
            actions={cardActions}
            onAdd={onAdd}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={DROP_ANIMATION}>{lifted ? <DealCard deal={lifted} /> : null}</DragOverlay>
    </DndContext>
  )
}

type BoardColumnProps = Omit<ComponentProps<typeof Column>, 'cards'> & {
  /** The column's cards in the drag's layout, while a drag has changed this column. */
  ids: readonly number[] | undefined
  byId: ReadonlyMap<number, Deal>
}

/** A column on the board. While a drag has changed it, it shows the cards of the drag's layout,
 * built once for each list of ids, so it draws again only when that list changes (PERF-3). */
const BoardColumn = memo(function BoardColumn({ ids, byId, ...props }: BoardColumnProps) {
  const own = props.column.deals
  const cards = useMemo(() => (ids ? ids.flatMap((id) => byId.get(id) ?? []) : own), [ids, byId, own])
  return <Column {...props} cards={cards} />
})

function translatedTop(active: Active): number | undefined {
  return active.rect.current.translated?.top
}

// --- The keyboard ---------------------------------------------------------------------------

type Step = 'up' | 'down' | 'left' | 'right'

const STEPS: Record<string, Step | undefined> = {
  [KeyboardCode.Up]: 'up',
  [KeyboardCode.Down]: 'down',
  [KeyboardCode.Left]: 'left',
  [KeyboardCode.Right]: 'right',
}

/** Where an arrow key takes a card: up and down within its column, and left and right to the
 * same place in the next column. Returns what to put the card over, and how. */
export function keyboardTarget(drag: Drag, step: Step): { id: UniqueIdentifier; edge: 'top' | 'bottom' | 'below' } | null {
  const stage = columnOf(drag.layout, drag.id)
  if (!stage) return null
  const ids = drag.layout[stage]
  const index = drag.spot.stage === stage ? drag.spot.index : ids.indexOf(drag.id)
  if (step === 'up' || step === 'down') {
    const next = index + (step === 'up' ? -1 : 1)
    const id = ids[next]
    if (id === undefined) return null
    return { id, edge: next > ids.indexOf(drag.id) ? 'bottom' : 'top' }
  }
  const neighbour = STAGE_IDS[STAGE_IDS.indexOf(stage) + (step === 'left' ? -1 : 1)]
  if (!neighbour) return null
  const others = drag.layout[neighbour]
  // The same place in that column, or below its last card if it's shorter, or its top if it's empty.
  const across = others[index]
  if (across !== undefined) return { id: across, edge: 'top' }
  const last = others[others.length - 1]
  return last === undefined ? { id: columnId(neighbour), edge: 'top' } : { id: last, edge: 'below' }
}
