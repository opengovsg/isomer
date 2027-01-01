import type { RefObject } from "react"

import { tableScrollFadeMask } from "./tableScrollFade"
import { useTableScrollFade } from "./useTableScrollFade"

export const useTableScrollFadeMask = (
  ref: RefObject<HTMLElement | null>,
  layoutKey: string,
): string | undefined => {
  const edges = useTableScrollFade(ref, layoutKey)
  return tableScrollFadeMask(edges)
}
