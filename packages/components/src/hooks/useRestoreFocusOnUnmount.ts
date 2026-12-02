import { useEffect } from "react"

export function useRestoreFocusOnUnmount(): void {
  useEffect(() => {
    const target = document.activeElement
    return () => {
      if (
        (!document.activeElement || document.activeElement === document.body) &&
        target instanceof HTMLElement &&
        target !== document.body &&
        document.contains(target)
      ) {
        target.focus()
      }
    }
  }, [])
}
