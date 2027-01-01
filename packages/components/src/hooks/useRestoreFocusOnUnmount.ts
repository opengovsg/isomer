import { useLayoutEffect } from "react"

export const useRestoreFocusOnUnmount = () => {
  useLayoutEffect(() => {
    const previouslyFocused = document.activeElement
    return () => {
      const focusedBeforeUnmount = document.activeElement
      queueMicrotask(() => {
        const isFocusLost = !focusedBeforeUnmount?.isConnected
        if (isFocusLost && previouslyFocused instanceof HTMLElement) {
          previouslyFocused.focus({ preventScroll: true })
        }
      })
    }
  }, [])
}
