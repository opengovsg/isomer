import { useFeatureValue } from "@growthbook/growthbook-react"
import { useEffect } from "react"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { useOptionalViewport } from "~/features/editing-experience/components/preview/ViewportProvider"
import { IS_PREVIEW_BLOCK_HIGHLIGHT_ENABLED_FEATURE_KEY } from "~/lib/growthbook"

// Whether preview ↔ drawer block highlighting is active (GrowthBook flag and
// not in full-screen preview).
export const useShowPreviewBlockHighlight = (): boolean => {
  const { setHoveredBlockIndex } = useEditorDrawerContext()
  const viewport = useOptionalViewport()?.viewport ?? "responsive"
  const isFeatureEnabled = useFeatureValue<boolean>(
    IS_PREVIEW_BLOCK_HIGHLIGHT_ENABLED_FEATURE_KEY,
    false,
  )
  const showPreviewBlockHighlight =
    isFeatureEnabled && viewport !== "fullscreen"

  useEffect(() => {
    if (!showPreviewBlockHighlight) {
      setHoveredBlockIndex(null)
    }
  }, [showPreviewBlockHighlight, setHoveredBlockIndex])

  return showPreviewBlockHighlight
}
