import { useEffect } from "react"

export const useRestoreFocusOnUnmount = () => {
  useEffect(() => {
    const previouslyFocused = document.activeElement
    return () => {
      const isFocusLost = document.activeElement === document.body
      if (isFocusLost && previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus({ preventScroll: true })
      }
    }
  }, [])
}
