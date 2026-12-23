import { useEffect, useState, type RefObject } from 'react'

type Side = 'top' | 'bottom'

/** Whether there's a place on the screen that all of these cover. */
function meet(...boxes: DOMRect[]): boolean {
  const isSideBySide = Math.max(...boxes.map((box) => box.left)) >= Math.min(...boxes.map((box) => box.right))
  return !isSideBySide && Math.max(...boxes.map((box) => box.top)) < Math.min(...boxes.map((box) => box.bottom))
}

/** The side of the window the messages in the corner go to, so that they never hide the control
 * that has the keyboard's focus (A11Y-2). They start at the bottom, and change sides only when
 * they'd cover it. `count` is how many messages there are. */
export function useClearOfFocus(messagesRef: RefObject<HTMLElement | null>, count: number): Side {
  const [side, setSide] = useState<Side>('bottom')

  useEffect(() => {
    let frame = 0
    function makeWay() {
      const messages = messagesRef.current
      if (!messages || count === 0) return setSide('bottom')
      const focused = document.activeElement
      if (!focused?.matches(':focus-visible') || messages.contains(focused)) return
      // The list's own box as well, because its oldest messages can be scrolled out of view.
      const [control, list] = [focused.getBoundingClientRect(), messages.getBoundingClientRect()]
      const isCovered = [...messages.children].some((message) => meet(control, list, message.getBoundingClientRect()))
      if (isCovered) setSide((current) => (current === 'bottom' ? 'top' : 'bottom'))
    }
    // A frame later, once the browser has scrolled to the control.
    function check() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(makeWay)
    }
    check()
    document.addEventListener('focusin', check)
    window.addEventListener('resize', check)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('focusin', check)
      window.removeEventListener('resize', check)
    }
  }, [messagesRef, count])

  return side
}
