import type { KeyboardEvent } from "react"

const TABBABLE_SELECTOR =
  'button, a[href], input:not([type="hidden"]), select, textarea, [tabindex]'

const isTabbable = (el: HTMLElement): boolean =>
  el.tabIndex >= 0 &&
  !el.matches(":disabled") &&
  !el.closest("[hidden], [inert]") &&
  el.getClientRects().length > 0 &&
  getComputedStyle(el).visibility === "visible"

export const containTabKeyDown = (event: KeyboardEvent<HTMLElement>): void => {
  if (
    event.key !== "Tab" ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.nativeEvent.isComposing ||
    event.defaultPrevented
  ) {
    return
  }

  const focusables = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR),
  ).filter(isTabbable)

  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  if (!first || !last) return

  const active = document.activeElement
  if (event.shiftKey) {
    if (active === first) {
      event.preventDefault()
      last.focus()
    }
  } else if (active === last) {
    event.preventDefault()
    first.focus()
  }
}
