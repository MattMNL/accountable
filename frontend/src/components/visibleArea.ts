/** Lower than this, as on a phone that's turned, the dialog's buttons would cover the field above them. */
const ROOM_FOR_BUTTONS = 150
/** Enough for a field with its ring. On a turned iPhone with its keyboard open, Safari can report less than can be seen,
 * and even less than nothing. */
const LEAST_HEIGHT = 64
/** What a form's fields are made of */
const FIELDS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

/** The window's own size, which neither the keyboard nor zooming in changes. */
function windowSize() {
  const { clientWidth, clientHeight } = document.documentElement
  return `${clientWidth} × ${clientHeight}`
}

/** Zoomed in by pinching, only a piece of the page's width can be seen. The browser's `scale` can't tell, because Safari
 * also raises it for a page whose text is enlarged. */
function isPinched(area: VisualViewport) {
  return area.width * 1.01 < document.documentElement.clientWidth
}

/** Keeps an open dialog in the part of the window that can be seen, which the on-screen keyboard makes smaller. Safari
 * lays its keyboard over the page and leaves the page as tall as it was, so the CSS alone can't tell. This gives the
 * dialog that part's top and height, as `--visible-top` and `--visible-height`, and marks it `data-low` when there's
 * hardly any room, for Dialog.module.css.
 *
 * To bring a low field above its keyboard, Safari also scrolls the page behind the dialog, and leaves it there. The
 * dialog shows the field by itself, so the page goes straight back to where it was.
 *
 * It's a ref for the dialog, so it starts when the dialog opens and stops when it closes. */
export function followVisibleArea(dialog: HTMLElement | null) {
  const area = window.visualViewport
  if (!dialog || !area) return
  let sizeFollowed = windowSize()
  const { scrollX, scrollY } = window
  const { pathname } = window.location

  const follow = () => {
    if (isPinched(area)) {
      // The dialog stays as it is. If the window itself changes, as when a phone is turned, it goes back to the sizes
      // in the CSS until it's zoomed out.
      if (windowSize() === sizeFollowed) return
      dialog.style.removeProperty('--visible-top')
      dialog.style.removeProperty('--visible-height')
      dialog.removeAttribute('data-low')
      return
    }
    sizeFollowed = windowSize()
    dialog.style.setProperty('--visible-top', `${area.offsetTop}px`)
    dialog.style.setProperty('--visible-height', `${Math.max(area.height, LEAST_HEIGHT)}px`)
    dialog.toggleAttribute('data-low', area.height < ROOM_FOR_BUTTONS)
  }

  const keepPage = () => {
    if (window.scrollY !== scrollY && window.location.pathname === pathname) window.scrollTo(scrollX, scrollY)
  }
  const pageScroll = () => {
    if (!isPinched(area)) keepPage()
  }

  /** A field low in the form would now be under the dialog's buttons, or below its edge. */
  const showField = () => {
    const field = document.activeElement
    if (isPinched(area) || !field || field === dialog || !dialog.contains(field)) return
    field.scrollIntoView({ block: dialog.hasAttribute('data-low') ? 'start' : 'nearest' })
  }

  const resize = () => {
    follow()
    showField()
  }
  /** While the keyboard stays open no `resize` comes, and Safari leaves a field that's tapped where it is, even partly
   * under the dialog's buttons. A button doesn't scroll the form, because it's in view already. */
  const focusMoved = ({ target }: FocusEvent) => {
    if (target instanceof Element && FIELDS.has(target.tagName)) showField()
  }
  follow()
  dialog.addEventListener('focusin', focusMoved)
  area.addEventListener('resize', resize)
  // Only the place here: bringing the field back would undo a swipe to the rest of the form.
  area.addEventListener('scroll', follow)
  window.addEventListener('scroll', pageScroll)
  return () => {
    dialog.removeEventListener('focusin', focusMoved)
    area.removeEventListener('resize', resize)
    area.removeEventListener('scroll', follow)
    window.removeEventListener('scroll', pageScroll)
    keepPage()
  }
}
