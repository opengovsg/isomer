import { useEffect, useRef, useState } from "react"

const FLASH_HOLD_DURATION_MS = 400
const FLASH_FADE_DURATION_MS = 900

export const BLOCK_FLASH_FADE_DURATION_MS = FLASH_FADE_DURATION_MS

interface UseBlockFlashHighlightParams {
  flashBlockIndex: number | null
  onFlashEnd: () => void
}

interface UseBlockFlashHighlightReturn {
  isFading: boolean
}

export const useBlockFlashHighlight = ({
  flashBlockIndex,
  onFlashEnd,
}: UseBlockFlashHighlightParams): UseBlockFlashHighlightReturn => {
  const [isFading, setIsFading] = useState(false)
  const onFlashEndRef = useRef(onFlashEnd)
  onFlashEndRef.current = onFlashEnd

  useEffect(() => {
    if (flashBlockIndex === null) {
      setIsFading(false)
      return
    }

    setIsFading(false)
    const fadeTimeout = setTimeout(
      () => setIsFading(true),
      FLASH_HOLD_DURATION_MS,
    )
    const endTimeout = setTimeout(
      () => onFlashEndRef.current(),
      FLASH_HOLD_DURATION_MS + FLASH_FADE_DURATION_MS,
    )

    return () => {
      clearTimeout(fadeTimeout)
      clearTimeout(endTimeout)
    }
  }, [flashBlockIndex])

  return { isFading }
}
