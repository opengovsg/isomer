import { useEffect, type RefObject } from "react"
import { getFocusableElements } from "~/utils/getFocusableElements"

export function useTabContainment(
  containerRef: RefObject<HTMLElement | null>,
  enabled: boolean,
): void {
  useEffect(() => {
    if (!enabled) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return

      const container = containerRef.current
      if (!container) return

      const active = document.activeElement
      if (!(active instanceof HTMLElement) || !container.contains(active))
        return

      const focusables = getFocusableElements(container)
      if (focusables.length === 0) return

      const first = focusables[0]!
      const last = focusables[focusables.length - 1]!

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

    document.addEventListener("keydown", onKeyDown, true)
    return () => document.removeEventListener("keydown", onKeyDown, true)
  }, [containerRef, enabled])
}
