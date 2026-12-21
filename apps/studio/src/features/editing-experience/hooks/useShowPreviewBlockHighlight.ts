import type { ViewportOptions } from "~/features/editing-experience/components/preview/IframeToolbar"
import { useOptionalViewport } from "~/features/editing-experience/components/preview/useOptionalViewport"

export const isPreviewBlockHighlightEnabled = (
  viewport: ViewportOptions,
): boolean => viewport !== "fullscreen"

export const useShowPreviewBlockHighlight = (): boolean => {
  const viewport = useOptionalViewport()?.viewport ?? "responsive"
  return isPreviewBlockHighlightEnabled(viewport)
}
