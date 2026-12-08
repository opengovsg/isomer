"use client"

import { useInteractionScriptLoader } from "~/hooks/useInteractionScriptLoader"
import { useQueryParams } from "~/hooks/useQueryParams"

// Reference: https://polyglot.gov.sg
export const Polyglot = () => {
  const [queryParams] = useQueryParams()

  useInteractionScriptLoader({
    src: "https://assets.polyglot.gov.sg/widget.js",
    timeout: queryParams.lang !== undefined ? 1 : undefined,
  })

  return <div id="polyglot-widget" />
}
