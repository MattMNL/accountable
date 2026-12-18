import { memo, useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Deal } from '../../api/types'
import buttonStyles from '../../components/Button.module.css'
import { Menu, MenuContent, MenuGroup, MenuItem, MenuSeparator, MenuTrigger } from '../../components/Menu'
import { StageMarker } from '../../components/StageMarker'
import { cx } from '../../lib/cx'
import { STAGES } from '../../lib/meta'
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

/** A card's ⋯ menu: Open, Edit, Move to the other stages, and Delete deal. Move to is a second
 * way to move a card, for anyone who finds it easier than dragging (PIPE-4).
 *
 * A board has hundreds of cards, and a menu costs as much to set up as the rest of its card, so
 * each card shows a plain button until the menu is wanted: when the pointer reaches the button,
 * or a press or key would open it (PERF-1). */
export const CardMenu = memo(function CardMenu({ deal, actions }: { deal: Deal; actions: CardActions }) {
  const [ready, setReady] = useState(false)
  const [open, setOpen] = useState(false)
  // The key that opened the menu came before the menu was there to see it.
  const [focusFirst, setFocusFirst] = useState(false)
  const focusedFirst = useCallback(() => setFocusFirst(false), [])
  const label = `Actions for ${deal.name}`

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
        onPointerEnter={() => setReady(true)}
        onPointerDown={(event: PointerEvent) => {
          // A drag starts from the card, not from its menu button.
          event.stopPropagation()
          if (event.button !== 0 || event.ctrlKey) return
          event.preventDefault()
          openNow(false)
        }}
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
        <button
          ref={trigger}
          type="button"
          className={cx(buttonStyles.icon, styles.menuButton)}
          aria-label={label}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {MORE}
        </button>
      </MenuTrigger>
      <MenuContent
        label={label}
        onCloseAutoFocus={(event) => {
          if (moved.current) event.preventDefault()
        }}
      >
        <MenuItem onSelect={() => actions.open(deal)}>Open</MenuItem>
        <MenuItem onSelect={() => actions.edit(deal)}>Edit</MenuItem>
        <MenuSeparator />
        <MenuGroup label="Move to">
          {STAGES.filter((stage) => stage.id !== deal.stage).map((stage) => (
            <MenuItem
              key={stage.id}
              icon={<StageMarker stage={stage.id} size={12} />}
              onSelect={() => {
                moved.current = true
                actions.moveTo(deal, stage.id)
              }}
            >
              {stage.name}
            </MenuItem>
          ))}
        </MenuGroup>
        <MenuSeparator />
        <MenuItem danger onSelect={() => actions.remove(deal)}>
          Delete deal
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}
