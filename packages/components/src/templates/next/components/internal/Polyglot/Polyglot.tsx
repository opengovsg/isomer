"use client"

import { useInteractionScriptLoader } from "~/hooks/useInteractionScriptLoader"
import { useQueryParams } from "~/hooks/useQueryParams"

const POLYGLOT_WIDGET_URL = "https://assets.polyglot.gov.sg/widget.js"
const POLYGLOT_STAGING_WIDGET_URL =
  "https://staging-assets.polyglot.gov.sg/widget.js"

interface PolyglotProps {
  useStagingScript?: boolean
}

// Reference: https://polyglot.gov.sg
export const Polyglot = ({ useStagingScript }: PolyglotProps) => {
  const [queryParams] = useQueryParams()

  useInteractionScriptLoader({
    src: useStagingScript ? POLYGLOT_STAGING_WIDGET_URL : POLYGLOT_WIDGET_URL,
    timeout: queryParams.lang !== undefined ? 1 : undefined,
  })

  return <div id="polyglot-widget" />
}
