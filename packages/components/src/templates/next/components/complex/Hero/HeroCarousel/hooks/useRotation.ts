import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
} from "react"
import { useIntersectionObserver } from "usehooks-ts"
import { useSwipe } from "~/hooks/useSwipe"
import { HERO_CAROUSEL_SLIDE_LIMITS } from "~/interfaces/complex/Hero/constants"

import { HERO_CAROUSEL_ROTATION_INTERVAL_MS } from "../constants"
import { useHeroCarouselPreview } from "../HeroCarouselPreviewContext"
import { useNavigation } from "./useNavigation"

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)"
const SLIDE_NAV_LABELS = new Set(["Previous slide", "Next slide"])

type RotationPhase = "pending" | "rotating" | "stopped"

const prefersReducedMotion = () =>
  window.matchMedia(REDUCED_MOTION_QUERY).matches

export const useRotation = (slideCount: number) => {
  const preview = useHeroCarouselPreview()
  // No provider rotates. A provider holds the slide only when autoplay is false.
  const blockRotation = preview?.autoplay === false
  const blockRotationRef = useRef(blockRotation)
  const { currentIndex, onGoTo } = useNavigation(slideCount)
  const [phase, setPhase] = useState<RotationPhase>("pending")
  const [isDocumentHidden, setIsDocumentHidden] = useState(false)
  const elapsedMsRef = useRef(0)
  const runningSinceRef = useRef<number | null>(null)

  const resetElapsed = useCallback(() => {
    elapsedMsRef.current = 0
    runningSinceRef.current = null
  }, [])

  // The hook starts "not intersecting". This hero should rotate until the
  // observer reports that it has left the viewport.
  const { ref: sectionRef, isIntersecting } = useIntersectionObserver({
    initialIsIntersecting: true,
    onChange: (intersecting) => {
      if (!intersecting) {
        resetElapsed()
      }
    },
  })
  const isOffscreen = !isIntersecting

  const stop = useCallback(() => {
    resetElapsed()
    setPhase("stopped")
  }, [resetElapsed])

  useEffect(() => {
    const media = window.matchMedia(REDUCED_MOTION_QUERY)
    const stopIfReduced = () => {
      if (prefersReducedMotion()) {
        setPhase("stopped")
      }
    }

    const becameAllowed = blockRotationRef.current && !blockRotation
    blockRotationRef.current = blockRotation

    setPhase((current) => {
      if (blockRotation || media.matches) {
        return "stopped"
      }
      if (becameAllowed || current === "pending") {
        return "rotating"
      }
      return current
    })

    media.addEventListener("change", stopIfReduced)
    return () => media.removeEventListener("change", stopIfReduced)
  }, [blockRotation])

  useEffect(() => {
    const syncVisibility = () => {
      if (document.hidden) {
        resetElapsed()
      }
      setIsDocumentHidden(document.hidden)
    }
    syncVisibility()
    document.addEventListener("visibilitychange", syncVisibility)
    return () =>
      document.removeEventListener("visibilitychange", syncVisibility)
  }, [resetElapsed])

  const hasEnoughSlides = slideCount >= HERO_CAROUSEL_SLIDE_LIMITS.minItems
  const canRotate =
    phase === "rotating" &&
    !isDocumentHidden &&
    !isOffscreen &&
    !blockRotation &&
    hasEnoughSlides

  useEffect(() => {
    if (!canRotate) {
      return
    }

    const startedAt = performance.now()
    runningSinceRef.current = startedAt
    const remaining = Math.max(
      0,
      HERO_CAROUSEL_ROTATION_INTERVAL_MS - elapsedMsRef.current,
    )
    const timeoutId = window.setTimeout(() => {
      elapsedMsRef.current = 0
      runningSinceRef.current = null
      onGoTo((currentIndex + 1) % slideCount)
    }, remaining)

    return () => {
      window.clearTimeout(timeoutId)
      if (runningSinceRef.current === null) {
        return
      }
      elapsedMsRef.current = Math.min(
        HERO_CAROUSEL_ROTATION_INTERVAL_MS,
        elapsedMsRef.current + (performance.now() - runningSinceRef.current),
      )
      runningSinceRef.current = null
    }
  }, [currentIndex, onGoTo, canRotate, slideCount])

  const onUserPrev = useCallback(() => {
    resetElapsed()
    if (slideCount === 0) {
      return
    }
    onGoTo((currentIndex - 1 + slideCount) % slideCount)
  }, [currentIndex, onGoTo, resetElapsed, slideCount])

  const onUserNext = useCallback(() => {
    resetElapsed()
    if (slideCount === 0) {
      return
    }
    onGoTo((currentIndex + 1) % slideCount)
  }, [currentIndex, onGoTo, resetElapsed, slideCount])

  const onSectionFocus = (event: FocusEvent<HTMLElement>) => {
    const label = event.target.getAttribute("aria-label")
    if (label && SLIDE_NAV_LABELS.has(label)) {
      return
    }
    stop()
  }

  const swipeProps = useSwipe({ onPrev: onUserPrev, onNext: onUserNext })

  const onRotationChange = useCallback(
    (next: "rotating" | "stopped") => {
      if (blockRotation) {
        preview.onAutoplayBlocked?.()
        return
      }
      resetElapsed()
      setPhase(next)
    },
    [blockRotation, preview, resetElapsed],
  )

  const showRotationControl = phase !== "pending" && hasEnoughSlides

  return {
    currentIndex,
    showLiveRegion: hasEnoughSlides,
    politeness: phase === "stopped" ? ("polite" as const) : ("off" as const),
    sectionProps: {
      ref: sectionRef,
      // Focus stops rotation, which is how keyboard and screen reader users
      // reach the call to action and pause control. Slide arrows and swipes keep
      // rotating and restart the interval. Hover and touch scrolling do not stop rotation.
      onFocus: onSectionFocus,
      ...swipeProps,
    },
    controlProps: {
      slideCount,
      currentIndex,
      onPrev: onUserPrev,
      onNext: onUserNext,
      rotation: showRotationControl
        ? {
            isRotating: phase === "rotating",
            showCountdown: canRotate,
            onChange: onRotationChange,
          }
        : undefined,
    },
  }
}
