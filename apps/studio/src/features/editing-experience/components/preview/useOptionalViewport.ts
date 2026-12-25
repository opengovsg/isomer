import { useContext } from "react"

import { ViewportContext } from "./ViewportProvider"

export function useOptionalViewport() {
  return useContext(ViewportContext)
}
