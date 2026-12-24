import { memo, useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type SyntheticEvent } from 'react'
import type { Deal } from '../../api/types'
import buttonStyles from '../../components/Button.module.css'
import { isTouch, Menu, MenuContent, MenuGroup, MenuItem, MenuSeparator, MenuTrigger } from '../../components/Menu'
import { StageMarker } from '../../components/StageMarker'
import { cx } from '../../lib/cx'
import { useText } from '../../lib/language'
import { STAGE_IDS, stageName } from '../../lib/meta'
import { useScreen } from '../../lib/screen'
import { DIRECTIONS, placeWithin } from './moves'
import styles from './Pipeline.module.css'
import type { CardActions } from './types'

// Lucide's "ellipsis" as a plain element: an icon component on each of hundreds of cards costs
// more to draw than the card's text (PERF-1).
const MORE = (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
    <circle cx="5" cy="12" r="1" />
  </svg>
)
const OPENING_KEYS = ['Enter', ' ', 'ArrowDown']

/** A drag starts from the card, not from its menu button, by mouse or by touch. */
const startsNoDrag = {
  onMouseDown: (event: SyntheticEvent) => event.stopPropagation(),
  onTouchStart: (event: SyntheticEvent) => event.stopPropagation(),
}

/** A card's ⋯ menu: Open, Edit, the moves within its stage, Move to the other stages, and Delete
 * deal. Its moves are a second way to do everything a drag does, for anyone who finds it easier,
 * and the only way on a phone (PIPE-4).
 *
 * A board has hundreds of cards, and a menu costs as much to set up as the rest of its card, so
 * each card shows a plain button until the menu is wanted: when the mouse reaches the button, or a
 * press, tap or key would open it (PERF-1). A tap opens it as the finger lifts, so a swipe that
 * starts on the button scrolls (Decision 40). */
export const CardMenu = memo(function CardMenu({ deal, actions }: { deal: Deal; actions: CardActions }) {
  const t = useText()
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(false)
  // The key that opened the menu came before the menu was there to see it.
  const [focusFirst, setFocusFirst] = useState(false)
  const focusedFirst = useCallback(() => setFocusFirst(false), [])
  const label = t('board.actionsFor', { name: deal.name })

  if (!ready) {
    const openNow = (byKeyboard: boolean) => {
      setReady(true)
      setOpen(true)
      setFocusFirst(byKeyboard)
    }
    return (
      <button
        type="button"
        className={cx(buttonStyles.icon, styles.menuButton)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={false}
        {...startsNoDrag}
        // A finger reaches the button as it lands, and the button must stay until it lifts.
        onPointerEnter={(event: PointerEvent) => {
          if (!isTouch(event)) setReady(true)
        }}
        onPointerDown={(event: PointerEvent) => {
          if (isTouch(event) || event.button !== 0 || event.ctrlKey) return
          event.preventDefault()
          openNow(false)
        }}
        onClick={() => openNow(false)}
        onKeyDown={(event: KeyboardEvent) => {
          if (!OPENING_KEYS.includes(event.key)) return
          event.preventDefault()
          openNow(true)
        }}
      >
        {MORE}
      </button>
    )
  }
  return (
    <ReadyMenu
      deal={deal}
      actions={actions}
      label={label}
      open={open}
      onOpenChange={setOpen}
      focusFirst={focusFirst}
      onFocusedFirst={focusedFirst}
    />
  )
})

type ReadyProps = {
  deal: Deal
  actions: CardActions
  label: string
  open: boolean
  onOpenChange: (open: boolean) => void
  focusFirst: boolean
  onFocusedFirst: () => void
}

function ReadyMenu({ deal, actions, label, open, onOpenChange, focusFirst, onFocusedFirst }: ReadyProps) {
  const trigger = useRef<HTMLButtonElement>(null)
  const isPhone = useScreen() === 'phone'
  // A card moved to another column takes its place there, and the board gives it the focus.
  const moved = useRef(false)

  // Opened by a key, the menu starts on its first item, as a menu opened by a key does.
  useEffect(() => {
    if (!open || !focusFirst) return
    const frame = requestAnimationFrame(() => {
      const menu = document.getElementById(trigger.current?.getAttribute('aria-controls') ?? '')
      menu?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
      onFocusedFirst()
    })
    return () => cancelAnimationFrame(frame)
  }, [open, focusFirst, onFocusedFirst])

  // Not modal: a modal menu turns off pointer events on the whole page while it's open, and
  // turning them back on restyles all of the board's thousands of elements in the frame that
  // shows a moved card (PERF-3). Arrow keys, Escape, a click outside and the focus work the same.
  return (
    <Menu
      open={open}
      modal={false}
      onOpenChange={(next) => {
        if (next) moved.current = false
        onOpenChange(next)
      }}
    >
      <MenuTrigger asChild>
        <button ref={trigger} type="button" className={cx(buttonStyles.icon, styles.menuButton)} aria-label={label} {...startsNoDrag}>
          {MORE}
        </button>
      </MenuTrigger>
      <MenuContent
        label={label}
        // Its ten or so items don't fit above or below a card halfway down a phone.
        side={isPhone ? 'left' : 'bottom'}
        onCloseAutoFocus={(event) => {
          if (moved.current) event.preventDefault()
        }}
      >
        <MenuItems
          deal={deal}
          actions={actions}
          onMove={() => {
            moved.current = true
          }}
        />
      </MenuContent>
    </Menu>
  )
}

/** What's in an open menu. The card's place is looked up as the menu opens, and the moves that
 * would change nothing are left out, such as "Move up" on the top card. */
function MenuItems({ deal, actions, onMove }: { deal: Deal; actions: CardActions; onMove: () => void }) {
  const t = useText()
  const [place] = useState(() => actions.placeOf(deal))
  const directions = place ? DIRECTIONS.filter((direction) => placeWithin(place, direction) !== null) : []
  return (
    <>
      <MenuItem onSelect={() => actions.open(deal)}>{t('board.open')}</MenuItem>
      <MenuItem onSelect={() => actions.edit(deal)}>{t('actions.edit')}</MenuItem>
      <MenuSeparator />
      {directions.length > 0 ? (
        <>
          <MenuGroup label={t('board.within', { stage: stageName(deal.stage) })}>
            {directions.map((direction) => (
              <MenuItem
                key={direction}
                onSelect={() => {
                  onMove()
                  actions.moveWithin(deal, direction)
                }}
              >
                {t(`board.${direction}`)}
              </MenuItem>
            ))}
          </MenuGroup>
          <MenuSeparator />
        </>
      ) : null}
      <MenuGroup label={t('board.moveTo')}>
        {STAGE_IDS.filter((stage) => stage !== deal.stage).map((stage) => (
          <MenuItem
            key={stage}
            icon={<StageMarker stage={stage} size={12} />}
            onSelect={() => {
              onMove()
              actions.moveTo(deal, stage)
            }}
          >
            {stageName(stage)}
          </MenuItem>
        ))}
      </MenuGroup>
      <MenuSeparator />
      <MenuItem danger onSelect={() => actions.remove(deal)}>
        {t('delete.deal.confirm')}
      </MenuItem>
    </>
  )
}
