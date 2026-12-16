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
  onBeforeBreakpointChange?: () => (() => void) | undefined
}

export const useNavigation = ({
  cardCount,
  onBeforeBreakpointChange,
}: UseNavigationProps) => {
  const observerRef = useRef<ResizeObserver | null>(null)
  const cardCountRef = useRef(cardCount)
  cardCountRef.current = cardCount
  const onBeforeBreakpointChangeRef = useRef(onBeforeBreakpointChange)
  onBeforeBreakpointChangeRef.current = onBeforeBreakpointChange

  const [cardsPerPage, setCardsPerPage] = useState(0)
  const [firstVisible, setFirstVisible] = useState(0)
  const firstVisibleRef = useRef(firstVisible)
  firstVisibleRef.current = firstVisible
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
      const afterBreakpointChange = onBeforeBreakpointChangeRef.current?.()
      flushSync(() => {
        setCardsPerPage(next)
        setAnnouncement((prev) => {
          if (!prev) return prev
          const currentCardCount = cardCountRef.current
          const nextPages = pageCount({
            cardCount: currentCardCount,
            cardsPerPage: next,
          })
          if (nextPages <= 1) return ""
          const nextPageIndex = pageIndexForFirstVisibleCard({
            firstVisibleIndex: Math.min(
              firstVisibleRef.current,
              currentCardCount - 1,
            ),
            cardsPerPage: next,
            cardCount: currentCardCount,
          })
          return `Page ${nextPageIndex + 1} of ${nextPages}`
        })
      })
      afterBreakpointChange?.()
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
