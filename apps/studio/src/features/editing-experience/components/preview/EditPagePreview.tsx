import type { IframeCallbackFnProps } from "~/types/dom"
import { Box } from "@chakra-ui/react"
import { HERO_STYLE } from "@opengovsg/isomer-components"
import { merge } from "lodash-es"
import { useCallback, useEffect } from "react"
import { createPortal } from "react-dom"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { useBlockFlashHighlight } from "~/features/editing-experience/hooks/useBlockFlashHighlight"
import { useBlockHighlight } from "~/features/editing-experience/hooks/useBlockHighlight"
import { withSuspense } from "~/hocs/withSuspense"
import { trpc } from "~/utils/trpc"

import { BlockHighlightOverlay } from "./BlockHighlightOverlay"
import { CarouselPreviewNotice } from "./CarouselPreviewNotice"
import { LoadingPreview } from "./LoadingPreview"
import PreviewWithCustomSitemap from "./PreviewWithCustomSitemap"
import { ViewportContainer } from "./ViewportContainer"
import { useViewport } from "./ViewportProvider"

const LoadingState = (): JSX.Element => {
  return (
    <Box bg="base.canvas.backdrop" height="100%" flexDirection="column">
      <Box
        px="2rem"
        pb="2rem"
        pt="1rem"
        overflowX="auto"
        height="100%"
        width="100%"
      >
        <LoadingPreview />
      </Box>
    </Box>
  )
}

const SuspendableEditPagePreview = (): JSX.Element => {
  const { viewport } = useViewport()
  const {
    previewPageState,
    pageId,
    updatedAt,
    siteId,
    permalink,
    title,
    hoveredBlockIndex,
    setHoveredBlockIndex,
    flashBlockIndex,
    setFlashBlockIndex,
    iframeDocument,
    setIframeDocument,
  } = useEditorDrawerContext()

  const showCarouselNotice =
    viewport !== "fullscreen" &&
    previewPageState.content.some(
      (block) =>
        block.type === "hero" && block.variant === HERO_STYLE.carousel.key,
    )

  const [siteMap] = trpc.site.getLocalisedSitemap.useSuspenseQuery({
    siteId,
    resourceId: pageId,
  })

  const handleIframeMount = useCallback(
    ({ document }: IframeCallbackFnProps) => {
      setIframeDocument(document ?? null)
    },
    [setIframeDocument],
  )

  useEffect(() => {
    if (!iframeDocument) return

    // Resolve which block (if any) a mouse event target belongs to by
    // walking up to the direct child of the shared content-blocks container.
    const resolveBlockIndex = (target: EventTarget | null): number | null => {
      const container = iframeDocument.querySelector(
        "[data-isomer-content-blocks]",
      )
      if (!container) return null

      let node = target as Node | null
      while (node && node.parentElement !== container) {
        node = node.parentElement
      }
      // NOTE: Deliberately not `instanceof HTMLElement` — react-frame-component
      // portals content into the iframe's own document, so DOM nodes there are
      // instances of the iframe's own HTMLElement global, not this window's.
      // `instanceof` checks against the parent realm's class silently fail.
      if (!node) return null

      const index = Array.prototype.indexOf.call(container.children, node)
      return index === -1 ? null : index
    }

    const handleMouseOver = (event: MouseEvent) => {
      const index = resolveBlockIndex(event.target)
      if (index !== null) setHoveredBlockIndex(index)
    }

    const handleMouseOut = (event: MouseEvent) => {
      const container = iframeDocument.querySelector(
        "[data-isomer-content-blocks]",
      )
      if (!container) return

      const related = event.relatedTarget as Node | null
      if (!related || !container.contains(related)) {
        setHoveredBlockIndex(null)
      }
    }

    iframeDocument.addEventListener("mouseover", handleMouseOver)
    iframeDocument.addEventListener("mouseout", handleMouseOut)

    return () => {
      iframeDocument.removeEventListener("mouseover", handleMouseOver)
      iframeDocument.removeEventListener("mouseout", handleMouseOut)
    }
  }, [iframeDocument, setHoveredBlockIndex])

  const { rect: highlightRect, label: highlightLabel } = useBlockHighlight({
    iframeDocument,
    hoveredBlockIndex,
    content: previewPageState.content,
  })

  const { rect: flashRect, label: flashLabel } = useBlockHighlight({
    iframeDocument,
    hoveredBlockIndex: flashBlockIndex,
    content: previewPageState.content,
  })

  const handleFlashEnd = useCallback(
    () => setFlashBlockIndex(null),
    [setFlashBlockIndex],
  )

  const { isFading: isFlashFading } = useBlockFlashHighlight({
    flashBlockIndex,
    onFlashEnd: handleFlashEnd,
  })

  return (
    <ViewportContainer
      siteId={siteId}
      callback={handleIframeMount}
      banner={showCarouselNotice ? <CarouselPreviewNotice /> : null}
    >
      <PreviewWithCustomSitemap
        {...merge(previewPageState, { page: { title } })}
        siteId={siteId}
        permalink={permalink}
        lastModified={updatedAt.toISOString()}
        version="0.1.0"
        siteMap={siteMap}
      />
      {/* Use a positioned overlay rather than styling the block directly —
      a background colour would paint behind the block's own content
      (invisible over opaque images/video), and an outline drawn on the
      block itself can only sit inside or across its edge, overlapping
      its content either way. */}
      {iframeDocument &&
        highlightRect &&
        createPortal(
          <BlockHighlightOverlay {...highlightRect} label={highlightLabel} />,
          iframeDocument.body,
        )}
      {/* Deliberately rendered even when it overlaps the hover overlay above
      (e.g. clicking a block you're already hovering) — the flash's hold/fade
      timer starts at click time regardless of render state, so gating this
      on hover would let the timer run out before the block stops being
      hovered, cutting the flash short or skipping it entirely. Overlapping
      the identical hover overlay is visually a no-op. */}
      {iframeDocument &&
        flashRect &&
        createPortal(
          <BlockHighlightOverlay
            {...flashRect}
            label={flashLabel}
            isFading={isFlashFading}
          />,
          iframeDocument.body,
        )}
    </ViewportContainer>
  )
}

export const EditPagePreview = withSuspense(
  SuspendableEditPagePreview,
  <LoadingState />,
)
