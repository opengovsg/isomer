import { useCallback, useRef, useState } from "react"
import { flushSync } from "react-dom"

import {
  pageCount,
  pageIndexForFirstVisibleCard,
  pageStartIndex,
} from "../utils/carousel"
import { CARDS_PER_PAGE_CSS_VAR } from "./constants"

interface UseNavigationProps {
  cardCount: number
  onBreakpointChange?: () => void
}

export const useNavigation = ({
  cardCount,
  onBreakpointChange,
}: UseNavigationProps) => {
  const observerRef = useRef<ResizeObserver | null>(null)
  const onBreakpointChangeRef = useRef(onBreakpointChange)
  onBreakpointChangeRef.current = onBreakpointChange

  const [cardsPerPage, setCardsPerPage] = useState(0)
  // Track the first visible card rather than the page index, so the position
  // survives cardsPerPage changing across breakpoints.
  const [firstVisible, setFirstVisible] = useState(0)
  const [announcement, setAnnouncement] = useState("")

  const viewportRef = useCallback((node: HTMLDivElement | null) => {
    observerRef.current?.disconnect()
    observerRef.current = null
    if (!node) return

    const readCardsPerPage = () =>
      Number.parseInt(
        getComputedStyle(node).getPropertyValue(CARDS_PER_PAGE_CSS_VAR),
        10,
      )

    let lastCardsPerPage = 0
    const initial = readCardsPerPage()
    if (Number.isFinite(initial) && initial > 0) {
      lastCardsPerPage = initial
      setCardsPerPage(initial)
    }

    if (typeof ResizeObserver === "undefined") return

    const observer = new ResizeObserver(() => {
      const next = readCardsPerPage()
      if (!Number.isFinite(next) || next <= 0 || next === lastCardsPerPage) {
        return
      }
      lastCardsPerPage = next
      flushSync(() => setCardsPerPage(next))
      onBreakpointChangeRef.current?.()
    })
    observer.observe(node)
    observerRef.current = observer
  }, [])

  const pages = pageCount({ cardCount, cardsPerPage })
  const pageIndex = pageIndexForFirstVisibleCard({
    firstVisibleIndex: Math.min(firstVisible, cardCount - 1),
    cardsPerPage,
    cardCount,
  })
  const showControls = cardsPerPage > 0 && cardCount > cardsPerPage
  const isLastPage = pageIndex >= pages - 1
  const pageStart = pageStartIndex({ pageIndex, cardsPerPage, cardCount })

  const goToPage = useCallback(
    (nextPage: number) => {
      if (cardsPerPage <= 0) return
      const clamped = Math.min(Math.max(nextPage, 0), pages - 1)
      setFirstVisible(
        pageStartIndex({ pageIndex: clamped, cardsPerPage, cardCount }),
      )
      setAnnouncement(`Page ${clamped + 1} of ${pages}`)
    },
    [cardCount, cardsPerPage, pages],
  )

  return {
    viewportRef,
    pageIndex,
    pages,
    cardsPerPage,
    showControls,
    isLastPage,
    pageStart,
    announcement,
    goToPage,
  }
}
