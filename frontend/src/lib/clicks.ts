/** Whether a click is the second half of a double click. A button that acts at once, such as Archive, ignores it, because
 * after the first half the next record, or the button that undoes it, can be under the pointer (PROD-5). A key press
 * isn't one. */
export function isRepeatedClick(event: { detail: number }): boolean {
  return event.detail > 1
}
