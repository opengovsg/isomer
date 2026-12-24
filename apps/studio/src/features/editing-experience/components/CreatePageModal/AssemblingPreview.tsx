import type { IframeCallbackFnProps } from "~/types/dom"
import {
  Box,
  Skeleton,
  useCallbackRef,
  usePrefersReducedMotion,
} from "@chakra-ui/react"
import { clamp } from "lodash-es"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ErrorBoundary } from "react-error-boundary"
import Suspense from "~/components/Suspense"
import { useSiteThemeCssVars } from "~/hooks/useSiteThemeCssVars"

import type { PageBuild } from "./useDocumentPage"
import { PreviewIframe } from "../preview/PreviewIframe"
import PreviewWithCustomSitemap from "../preview/PreviewWithCustomSitemap"
import { BrowserFrame } from "./BrowserFrame"
import { useCreatePageWizard } from "./CreatePageWizardContext"
import { countRevealParts, getRevealedContent } from "./revealContent"

const DESKTOP_PAGE_WIDTH = 1280
const REVEAL_MS = 12_000
const MIN_STEP_MS = 500
const MAX_STEP_MS = 1_200
const MAX_STEPS = 30
const REVEALED_PAUSE_MS = 900

const isElement = (node: Node): node is HTMLElement =>
  node.nodeType === Node.ELEMENT_NODE

const isPageShell = (element: HTMLElement) =>
  element.querySelector("footer") !== null

const blockLinks = ({ document }: IframeCallbackFnProps) => {
  const root = document?.querySelector<HTMLElement>("#frame-root")
  if (root) root.inert = true
}

const allowKeyboardScrolling = (document: Document) => {
  document.body.tabIndex = 0
  document.body.setAttribute("role", "region")
  document.body.setAttribute("aria-label", "Preview of your page")
}

const animateNewBlocks = ({ document, window }: IframeCallbackFnProps) => {
  if (!document || !window) return
  const observer = new MutationObserver((mutations) => {
    const added = mutations
      .flatMap(({ addedNodes }) => [...addedNodes])
      .filter(isElement)
      .filter((element) => !isPageShell(element))
    for (const element of added) {
      element.animate(
        [
          { opacity: 0, transform: "translateY(48px) scale(0.97)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 600, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.1)" },
      )
    }
    const last = added.at(-1)
    if (!last) return
    const { top, bottom } = last.getBoundingClientRect()
    // Shows the start of anything taller than the window
    const distance = Math.min(bottom - window.innerHeight + 80, top - 80)
    window.scrollBy({
      top: Math.max(0, distance),
      behavior: "smooth",
    })
  })
  observer.observe(document.body, { childList: true, subtree: true })
  return () => observer.disconnect()
}

const RevealingPage = ({ preview, isReady, isStill }: RevealingPageProps) => {
  const { siteId, formMethods, onRevealed } = useCreatePageWizard()
  const finishReveal = useCallbackRef(onRevealed)
  const themeCssVars = useSiteThemeCssVars({ siteId })
  const [title, permalink] = formMethods.getValues(["title", "permalink"])
  const partCount = countRevealParts(preview.content)
  const partsPerStep = Math.ceil(partCount / MAX_STEPS)
  const [shownCount, setShownCount] = useState(isStill ? partCount : 0)
  const [hasRendered, setHasRendered] = useState(false)
  const frameWindow = useRef<Window | null>()
  const handleFrame = useCallback(
    (frame: IframeCallbackFnProps) => {
      frameWindow.current = frame.window
      blockLinks(frame)
      return isStill ? undefined : animateNewBlocks(frame)
    },
    [isStill],
  )
  useEffect(() => {
    const document = frameWindow.current?.document
    if (isReady && document) allowKeyboardScrolling(document)
  }, [isReady])
  const handleRendered = useCallback(() => setHasRendered(true), [])

  useEffect(() => {
    if (!hasRendered) return
    const isDone = shownCount >= partCount
    const stepMs = clamp(
      (REVEAL_MS * partsPerStep) / partCount,
      MIN_STEP_MS,
      MAX_STEP_MS,
    )
    const timer = setTimeout(
      () => {
        if (!isDone) {
          setShownCount(shownCount + partsPerStep)
          return
        }
        frameWindow.current?.scrollTo({ top: 0, behavior: "smooth" })
        finishReveal()
      },
      isDone ? REVEALED_PAUSE_MS : stepMs,
    )
    return () => clearTimeout(timer)
  }, [finishReveal, hasRendered, partCount, partsPerStep, shownCount])

  const mutablePageCopy = useMemo(
    () =>
      structuredClone({
        ...preview,
        content: getRevealedContent(
          preview.content,
          shownCount,
        ) as typeof preview.content,
      }),
    [preview, shownCount],
  )

  return (
    <PreviewIframe
      preventPointerEvents
      style={themeCssVars}
      callback={handleFrame}
    >
      <PreviewWithCustomSitemap
        {...mutablePageCopy}
        siteId={siteId}
        permalink={`/${permalink}`}
        overrides={{ page: { title } }}
        siteMap={{
          id: "0",
          layout: "content",
          title: "Root",
          summary: "",
          lastModified: new Date().toISOString(),
          permalink: "",
        }}
        onRendered={handleRendered}
      />
    </PreviewIframe>
  )
}

interface AssemblingPreviewProps {
  preview: Extract<PageBuild, { preview: unknown }>["preview"]
  isReady: boolean
}
interface RevealingPageProps extends AssemblingPreviewProps {
  isStill: boolean
}

export const AssemblingPreview = ({
  preview,
  isReady,
}: AssemblingPreviewProps) => {
  const { onRevealed } = useCreatePageWizard()
  const isStill = usePrefersReducedMotion()
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: DESKTOP_PAGE_WIDTH, height: 0 })

  useEffect(() => {
    if (!containerRef.current) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize(entry.contentRect)
    })
    observer.observe(containerRef.current)
    return () => observer.disconnect()
  }, [])
  const scale = Math.max(size.width / DESKTOP_PAGE_WIDTH, 0.1)

  return (
    <BrowserFrame isInteractive={isReady}>
      <Box ref={containerRef} position="absolute" inset={0}>
        <Box
          w={`${DESKTOP_PAGE_WIDTH}px`}
          transformOrigin="top left"
          style={{
            height: `${size.height / scale}px`,
            transform: `scale(${scale})`,
          }}
        >
          <ErrorBoundary fallback={<></>} onError={onRevealed}>
            <Suspense fallback={<Skeleton h="100%" />}>
              <RevealingPage
                preview={preview}
                isReady={isReady}
                isStill={isStill}
              />
            </Suspense>
          </ErrorBoundary>
        </Box>
      </Box>
    </BrowserFrame>
  )
}
