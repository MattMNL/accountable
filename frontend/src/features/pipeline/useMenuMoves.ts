import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react'
import { keys } from '../../api/keys'
import type { Deal, Pipeline } from '../../api/types'
import { useToast } from '../../components/Toasts'
import { formatNumber } from '../../lib/format'
import { stageName } from '../../lib/meta'
import { useMoveDeal } from './api'
import { findCard, placeWithin, type Place } from './moves'
import type { CardActions } from './types'

/** Finds a card's link, in the stage it's in now. */
export function cardSelector(dealId: number, stage: Deal['stage']): string {
  return `[data-stage="${stage}"] a[data-deal="${dealId}"]`
}

/** Gives the focus to something on the board, by its selector, as soon as it's there to take it.
 * A moved card is drawn anew in its new place, a moment after the move. Null forgets it. */
export function useFocusOnceDrawn(boardRef: RefObject<HTMLElement | null>): (selector: string | null) => void {
  const wanted = useRef<string | null>(null)
  useEffect(() => {
    if (wanted.current === null) return
    const target = boardRef.current?.querySelector<HTMLElement>(wanted.current)
    if (!target) return
    wanted.current = null
    if (document.activeElement !== target) target.focus()
  })
  return useCallback((selector) => {
    wanted.current = selector
  }, [])
}

/** Says where the focus goes after a move, as a selector for useFocusOnceDrawn. */
export type FocusAfterMove = (board: Pipeline, deal: Deal, to: Place) => string

/** What a card's menu does to move the card (PIPE-4): within its stage, or to the top of another.
 * A message says where it went. The board and the phone's one stage both use this, and differ
 * only in where the focus goes next. */
export function useMenuMoves(
  focusOn: (selector: string | null) => void,
  focusAfter: FocusAfterMove,
): Pick<CardActions, 'moveTo' | 'moveWithin' | 'placeOf'> {
  const client = useQueryClient()
  const move = useMoveDeal()
  const toast = useToast()

  return useMemo(() => {
    const board = () => client.getQueryData<Pipeline>(keys.pipeline())

    async function moveCardTo(deal: Deal, to: Place, message: string) {
      const before = board()
      if (!before) return
      focusOn(focusAfter(before, deal, to))
      const moved = await move(deal.id, to)
      if (moved) toast(message)
      else focusOn(null)
    }

    const placeOf: CardActions['placeOf'] = (deal) => {
      const current = board()
      const place = current ? findCard(current, deal.id) : null
      if (!current || !place) return null
      const count = current.columns.find((column) => column.stage === place.stage)?.deals.length ?? 0
      return { stage: place.stage, index: place.index, count }
    }

    return {
      placeOf,
      moveTo: (deal, stage) => void moveCardTo(deal, { stage, index: 0 }, `Moved ${deal.name} to ${stageName(stage)}`),
      moveWithin: (deal, direction) => {
        const place = placeOf(deal)
        const index = place ? placeWithin(place, direction) : null
        if (!place || index === null) return
        const where = `${formatNumber(index + 1)} of ${formatNumber(place.count)} in ${stageName(place.stage)}`
        void moveCardTo(deal, { stage: place.stage, index }, `Moved ${deal.name} to ${where}`)
      },
    }
  }, [client, move, toast, focusOn, focusAfter])
}
