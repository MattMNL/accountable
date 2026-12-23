import type { Deal, StageId } from '../../api/types'
import type { Direction, Place } from './moves'

/** What a card's menu can do. The board makes one of these and keeps it, so cards don't draw
 * again when it changes. */
export type CardActions = {
  open: (deal: Deal) => void
  edit: (deal: Deal) => void
  remove: (deal: Deal) => void
  /** To the top of another stage. */
  moveTo: (deal: Deal, stage: StageId) => void
  /** To another place in its own stage. */
  moveWithin: (deal: Deal, direction: Direction) => void
  /** Where the card is now and how many its stage has, looked up when its menu opens, so a card
   * doesn't draw again each time one above it moves. */
  placeOf: (deal: Deal) => (Place & { count: number }) | null
}

/** What the page gives the board. The board adds the moves, which need its focus. */
export type PageActions = Pick<CardActions, 'open' | 'edit' | 'remove'>
