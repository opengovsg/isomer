import type { PropsWithChildren } from "react"
import { createContext, useState } from "react"

import type { ViewportOptions } from "./IframeToolbar"

export const ViewportContext = createContext<{
  viewport: ViewportOptions
  setViewport: (viewport: ViewportOptions) => void
} | null>(null)

export function ViewportProvider({ children }: PropsWithChildren) {
  const [viewport, setViewport] = useState<ViewportOptions>("responsive")

  return (
    <ViewportContext.Provider value={{ viewport, setViewport }}>
      {children}
    </ViewportContext.Provider>
  )
}
