import { useOptionalViewport } from "~/features/editing-experience/components/preview/ViewportProvider"

// Preview ↔ drawer block highlighting is disabled in full-screen preview.
export const useShowPreviewBlockHighlight = (): boolean => {
  const viewport = useOptionalViewport()?.viewport ?? "responsive"
  return viewport !== "fullscreen"
}
