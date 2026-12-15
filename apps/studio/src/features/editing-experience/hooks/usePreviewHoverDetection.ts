import { CONTENT_BLOCK_INDEX_ATTR } from "@opengovsg/isomer-components"
import { useEffect } from "react"
import { getContentIndexFromElement } from "~/features/editing-experience/utils/getBlockElement"

const PREVIEW_TOOLBAR_SELECTOR = "[data-isomer-preview-toolbar]"

export const shouldKeepHoverOnMouseOut = ({
  fromTarget,
  relatedTarget,
  relatedContentIndex,
}: {
  fromTarget: Element | null
  relatedTarget: Node | null
  relatedContentIndex: number | null
}): boolean => {
  if (relatedContentIndex !== null) {
    return true
  }

  const fromMarked = fromTarget?.closest?.(`[${CONTENT_BLOCK_INDEX_ATTR}]`)
  if (fromMarked?.parentElement && relatedTarget === fromMarked.parentElement) {
    return true
  }

  const relatedElement = relatedTarget as Element | null
  if (relatedElement?.closest?.(PREVIEW_TOOLBAR_SELECTOR)) {
    return true
  }

  return false
}

export const usePreviewHoverDetection = (
  iframeDocument: Document | null,
  setHoveredBlockIndex: (index: number | null) => void,
  enabled = true,
): void => {
  useEffect(() => {
    if (!enabled) {
      setHoveredBlockIndex(null)
      return
    }
    if (!iframeDocument) return

    const handleMouseOver = (event: MouseEvent) => {
      const contentIndex = getContentIndexFromElement(
        event.target as Element | null,
      )
      if (contentIndex !== null) setHoveredBlockIndex(contentIndex)
    }

    const handleMouseOut = (event: MouseEvent) => {
      const related = event.relatedTarget as Node | null
      if (
        related &&
        shouldKeepHoverOnMouseOut({
          fromTarget: event.target as Element | null,
          relatedTarget: related,
          relatedContentIndex: getContentIndexFromElement(
            related as Element | null,
          ),
        })
      ) {
        return
      }

      setHoveredBlockIndex(null)
    }

    iframeDocument.addEventListener("mouseover", handleMouseOver)
    iframeDocument.addEventListener("mouseout", handleMouseOut)

    return () => {
      iframeDocument.removeEventListener("mouseover", handleMouseOver)
      iframeDocument.removeEventListener("mouseout", handleMouseOut)
    }
  }, [iframeDocument, setHoveredBlockIndex, enabled])
}
