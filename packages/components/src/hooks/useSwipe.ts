import { useRef, type MouseEvent, type PointerEvent } from "react"

const SWIPE_THRESHOLD_PX = 40

interface UseSwipeProps {
  onPrev: () => void
  onNext: () => void
}

// The target element also needs `touch-action: pan-y pinch-zoom`, otherwise the
// browser can claim the gesture and cancel the pointer before it is released.
export const useSwipe = ({ onPrev, onNext }: UseSwipeProps) => {
  const swipeRef = useRef<{
    pointerId: number
    x: number
    y: number
  } | null>(null)
  const suppressClickRef = useRef(false)

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    suppressClickRef.current = false
    // Only touch can swipe; mouse drags (e.g. text selection) must not change slides.
    if (event.pointerType !== "touch") {
      swipeRef.current = null
      return
    }
    swipeRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    }
  }

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const start = swipeRef.current
    swipeRef.current = null
    if (!start || start.pointerId !== event.pointerId) {
      return
    }

    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) <= Math.abs(dy)) {
      return
    }

    // Block the synthetic click after a swipe so links under the finger do not fire.
    suppressClickRef.current = true
    if (dx < 0) {
      onNext()
    } else {
      onPrev()
    }
  }

  const onPointerCancel = () => {
    swipeRef.current = null
  }

  const onClickCapture = (event: MouseEvent<HTMLElement>) => {
    if (!suppressClickRef.current) {
      return
    }
    suppressClickRef.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  return { onPointerDown, onPointerUp, onPointerCancel, onClickCapture }
}
