// What a screen reader hears while a card is moved with the keyboard or the pointer (PIPE-4,
// A11Y-1), such as "Picked up Northwind renewal. Proposal, position 3 of 12."
import type { StageId } from '../../api/types'
import { stageName } from '../../lib/meta'

/** Where a card is. `position` counts from 1. */
export type Spot = { name: string; stage: StageId; position: number; count: number }

export const INSTRUCTIONS =
  'To move this deal, press Space, then use the arrow keys. Press Space again to drop it, or Escape to cancel. Press Enter to open the deal.'

function where({ stage, position, count }: Spot): string {
  return `${stageName(stage)}, position ${position} of ${count}.`
}

export function pickedUp(spot: Spot): string {
  return `Picked up ${spot.name}. ${where(spot)}`
}

export function movedOver(spot: Spot): string {
  return where(spot)
}

export function dropped(spot: Spot): string {
  return `Dropped ${spot.name}. ${where(spot)}`
}

export function cancelled(spot: Spot): string {
  return `Cancelled. ${spot.name} is back in ${where(spot)}`
}
