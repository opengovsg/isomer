import { useOptionalViewport } from "./useOptionalViewport"

export function useViewport() {
  const value = useOptionalViewport()
  if (!value) {
    throw new Error("useViewport must be used within a ViewportProvider")
  }
  return value
}
