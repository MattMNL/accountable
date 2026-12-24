// What a screen reader hears while a card is moved with the keyboard or the pointer (PIPE-4,
// A11Y-1), such as "Picked up Northwind renewal. Proposal, position 3 of 12."
import type { StageId } from '../../api/types'
import { t } from '../../lib/language'
import { stageName } from '../../lib/meta'

/** Where a card is. `position` counts from 1. */
export type Spot = { name: string; stage: StageId; position: number; count: number }

function words({ name, stage, position, count }: Spot) {
  return { name, stage: stageName(stage), position, total: count }
}

export function pickedUp(spot: Spot): string {
  return t('board.pickedUp', words(spot))
}

export function movedOver(spot: Spot): string {
  return t('board.movedOver', words(spot))
}

export function dropped(spot: Spot): string {
  return t('board.dropped', words(spot))
}

export function cancelled(spot: Spot): string {
  return t('board.cancelled', words(spot))
}
