import type { PolyglotProps } from "~/interfaces"

import { PolyglotClient } from "./PolyglotClient"

// Chosen server-side so the staging URL stays out of the client bundle.
const POLYGLOT_WIDGET_URL = "https://assets.polyglot.gov.sg/widget.js"
const POLYGLOT_STAGING_WIDGET_URL =
  "https://staging-assets.polyglot.gov.sg/widget.js"

export const Polyglot = ({ useStagingScript }: PolyglotProps) => {
  return (
    <PolyglotClient
      scriptUrl={
        useStagingScript ? POLYGLOT_STAGING_WIDGET_URL : POLYGLOT_WIDGET_URL
      }
    />
  )
}
