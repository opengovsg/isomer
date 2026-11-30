"use client"

import type { WogaaSentimentTriggerClientProps } from "~/interfaces"
import type { SentimentPromptState } from "~/utils/sentimentPromptState"
import { useEffect } from "react"
import { getSingaporeDateYYYYMMDD } from "~/utils/getSingaporeDate"
import {
  canAskForSentiment,
  parseSentimentPromptState,
  recordAsk,
  recordContentPageView,
  recordRated,
} from "~/utils/sentimentPromptState"

declare global {
  interface Window {
    wogaaCustom?: {
      sentiments?: {
        showRatingPopup?: () => void
      }
    }
  }
}

// Shared across tabs so the limits apply to the whole visit, not each tab
export const WOGAA_SENTIMENT_STATE_STORAGE_KEY = "isomer-wogaa-sentiment-prompt"

// Fired by WOGAA's <wog-sentiments> pop-up when a rating is submitted, whether
// we opened it or the visitor clicked the widget. It bubbles and is composed,
// so it reaches `document`. Not part of WOGAA's documented API: if it is ever
// renamed, the limits on how often we ask still apply.
const WOGAA_RATING_SUBMIT_EVENT = "ratingSubmit"

// wogaa.js is loaded async, so `window.wogaaCustom` may not be ready yet
// when a trigger fires. Poll briefly before giving up.
const WOGAA_READY_POLL_INTERVAL_MS = 500
const WOGAA_READY_MAX_WAIT_MS = 10_000

// Used when localStorage is blocked or full (e.g. some private modes), so the
// limits still hold across client-side navigation within this tab
let inMemoryState: string | null = null
// Once a write fails, stored state may be stale, so keep using memory instead
let canUseStorage = true

const readState = (): SentimentPromptState => {
  let raw: string | null = inMemoryState

  if (canUseStorage) {
    try {
      raw = localStorage.getItem(WOGAA_SENTIMENT_STATE_STORAGE_KEY)
    } catch {
      canUseStorage = false
    }
  }

  return parseSentimentPromptState(raw, getSingaporeDateYYYYMMDD())
}

const writeState = (state: SentimentPromptState) => {
  const raw = JSON.stringify(state)
  inMemoryState = raw

  if (!canUseStorage) {
    return
  }

  try {
    localStorage.setItem(WOGAA_SENTIMENT_STATE_STORAGE_KEY, raw)
  } catch {
    canUseStorage = false
  }
}

const getScrollDepth = () => {
  const { scrollHeight, clientHeight } = document.documentElement
  const scrollTop =
    document.documentElement.scrollTop || document.body.scrollTop

  // Pages that fit on one screen cannot be scrolled; rely on the timer instead
  if (scrollHeight <= clientHeight) {
    return 0
  }

  return (scrollTop + clientHeight) / scrollHeight
}

// Reference: https://docs.wogaa.sg/web-implementation/optional-features/events-triggered-sentiments-pop-up
export const WogaaSentimentTriggerClient = ({
  permalink,
  isAutoTriggerPage,
  delayMs,
  scrollDepthThreshold,
  maxAsks,
  pagesBetweenAsks,
}: WogaaSentimentTriggerClientProps) => {
  // Runs on every page so ratings made via the WOGAA widget also stop the prompts
  useEffect(() => {
    const handleRatingSubmit = () => writeState(recordRated(readState()))

    document.addEventListener(WOGAA_RATING_SUBMIT_EVENT, handleRatingSubmit)

    return () => {
      document.removeEventListener(
        WOGAA_RATING_SUBMIT_EVENT,
        handleRatingSubmit,
      )
    }
  }, [])

  useEffect(() => {
    if (!isAutoTriggerPage) {
      return
    }

    const rules = { maxAsks, pagesBetweenAsks }
    // Reloads are not counted, which also stops React's development-only
    // double run of effects from counting a page twice
    const state = recordContentPageView(readState(), permalink)
    writeState(state)

    if (!canAskForSentiment(state, rules)) {
      return
    }

    let hasFired = false
    let pollIntervalId: ReturnType<typeof setInterval> | undefined
    let timeoutId: ReturnType<typeof setTimeout> | undefined
    let remainingMs = delayMs
    let timerStartedAt = 0

    const showWhenReady = () => {
      const startedAt = Date.now()

      const tryShow = () => {
        const showRatingPopup = window.wogaaCustom?.sentiments?.showRatingPopup

        if (showRatingPopup) {
          clearInterval(pollIntervalId)

          // Another tab may have asked, or the visitor rated, since this page loaded
          if (!canAskForSentiment(readState(), rules)) {
            return
          }

          try {
            showRatingPopup()
            // Only count the ask once WOGAA has opened the pop-up
            writeState(recordAsk(readState()))
          } catch (error) {
            // Don't let the third-party script break the page, but keep a trace
            console.warn("Failed to show the WOGAA Sentiments pop-up", error)
          }
          return
        }

        if (Date.now() - startedAt >= WOGAA_READY_MAX_WAIT_MS) {
          clearInterval(pollIntervalId)
        }
      }

      pollIntervalId = setInterval(tryShow, WOGAA_READY_POLL_INTERVAL_MS)
      tryShow()
    }

    // The timer only counts time while the tab is visible, so a page opened in
    // a background tab does not use up an ask before it is seen
    const startTimer = () => {
      if (hasFired || timeoutId !== undefined) {
        return
      }

      if (document.visibilityState !== "visible") {
        return
      }

      timerStartedAt = Date.now()
      timeoutId = setTimeout(fire, remainingMs)
    }

    const pauseTimer = () => {
      if (timeoutId === undefined) {
        return
      }

      clearTimeout(timeoutId)
      timeoutId = undefined
      remainingMs = Math.max(0, remainingMs - (Date.now() - timerStartedAt))
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        startTimer()
      } else {
        pauseTimer()
      }
    }

    const handleScroll = () => {
      if (getScrollDepth() >= scrollDepthThreshold) {
        fire()
      }
    }

    const removeListeners = () => {
      window.removeEventListener("scroll", handleScroll)
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }

    function fire() {
      if (hasFired) {
        return
      }

      hasFired = true
      pauseTimer()
      removeListeners()
      showWhenReady()
    }

    window.addEventListener("scroll", handleScroll, { passive: true })
    document.addEventListener("visibilitychange", handleVisibilityChange)
    startTimer()

    return () => {
      pauseTimer()
      clearInterval(pollIntervalId)
      removeListeners()
    }
  }, [
    permalink,
    isAutoTriggerPage,
    delayMs,
    scrollDepthThreshold,
    maxAsks,
    pagesBetweenAsks,
  ])

  return null
}
