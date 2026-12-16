import type { Deal, StageId } from '../../api/types'

/** What a card's menu can do. The board makes one of these and keeps it, so cards don't draw
 * again when it changes. */
export type CardActions = {
  open: (deal: Deal) => void
  edit: (deal: Deal) => void
  remove: (deal: Deal) => void
  moveTo: (deal: Deal, stage: StageId) => void
}
