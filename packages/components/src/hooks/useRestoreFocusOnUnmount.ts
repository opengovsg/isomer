import { useEffect, useRef } from "react"

export function useRestoreFocusOnUnmount(): void {
  const restoreTargetRef = useRef<Element | null>(null)

  useEffect(() => {
    restoreTargetRef.current = document.activeElement
    return () => {
      const target = restoreTargetRef.current
      if (target instanceof HTMLElement && document.contains(target)) {
        target.focus()
      }
    }
  }, [])
}
