import type { GrowthBook } from "@growthbook/growthbook-react"
import { env } from "~/env.mjs"

export const ENABLE_CODEBUILD_JOBS = "enable-codebuild-jobs"
export const ENABLE_EMAILS_FOR_SCHEDULED_PUBLISHES_FEATURE_KEY =
  "enable-emails-for-scheduled-publishes"
export const ENABLE_EMAILS_FOR_REGULAR_PUBLISHES_FEATURE_KEY =
  "enable-emails-for-regular-publishes"
export const BANNER_FEATURE_KEY = "isomer-next-banner"
export const IS_SINGPASS_ENABLED_FEATURE_KEY = "is-singpass-enabled"
export const EGAZETTE_INFO_FEATURE_KEY = "egazette-info"
// Gates the audit-log export surface (settings sidenav entry + page). OFF by
// default so the feature can ship dark and be enabled per-environment.
export const IS_AUDIT_LOG_ENABLED_FEATURE_KEY = "is-audit-log-enabled"
// When OFF (default): gazette ingestion targets Algolia directly.
// When ON: gazette ingestion is routed to SearchSG instead.
export const ENABLE_SEARCHSG_GAZETTE_INGESTION =
  "enable-searchsg-gazette-ingestion"
// Targets users by `email` attribute to grant access to the central banner
export const IS_CENTRAL_NOTIFICATION_BANNER_ENABLED_FEATURE_KEY =
  "is-central-notification-banner-enabled"
// Kill switch for registering uploads in the asset registry and tagging them
// private. OFF by default: uploads then behave as before, and the backfill
// registers anything uploaded while it is off.
export const IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY = "is-asset-registry-enabled"
// Gates agency contact collection: job function and designation in the profile
// modal, the yearly confirmation, the main POC column and its nudge. OFF by
// default so it can ship dark.
export const IS_SITE_CONTACTS_ENABLED_FEATURE_KEY = "is-site-contacts-enabled"

// Gates the live AI Gateway call. The value is the sites in the canary.
// An empty list is off everywhere. Widen `enabledSites` over time. To limit
// the canary to specific people, target their `email` in GrowthBook and serve
// this same shape. The server sets `email` before reading the flag.
export const ENABLE_AI_ALT_TEXT_GENERATION_FEATURE_KEY =
  "enable-ai-alt-text-generation"
// `interface` has no string index signature, so it is not a GrowthBook JSONValue.
// oxlint-disable-next-line typescript/consistent-type-definitions
export type AiAltTextGenerationFeatureValue = {
  enabledSites: string[]
}
export const ENABLE_AI_ALT_TEXT_GENERATION_FEATURE_KEY_FALLBACK_VALUE: AiAltTextGenerationFeatureValue =
  { enabledSites: [] }

export const isAiAltTextGenerationEnabledForSite = ({
  value,
  siteId,
}: {
  value: AiAltTextGenerationFeatureValue
  siteId: number
}): boolean => value.enabledSites.includes(siteId.toString())

export const getIsAiAltTextGenerationEnabled = async ({
  gb,
  siteId,
  email,
}: {
  gb: GrowthBook
  siteId: number
  email: string
}): Promise<boolean> => {
  await gb.setAttributes({ email })
  return isAiAltTextGenerationEnabledForSite({
    value: gb.getFeatureValue(
      ENABLE_AI_ALT_TEXT_GENERATION_FEATURE_KEY,
      ENABLE_AI_ALT_TEXT_GENERATION_FEATURE_KEY_FALLBACK_VALUE,
    ),
    siteId,
  })
}

export const IS_SINGPASS_ENABLED_FEATURE_KEY_FALLBACK_VALUE = true

interface GetIsSingpassEnabledProps {
  gb: GrowthBook
}

export const getIsSingpassEnabled = ({
  gb,
}: GetIsSingpassEnabledProps): boolean => {
  if (env.NEXT_PUBLIC_DANGEROUSLY_SKIP_SINGPASS) return false
  return gb.getFeatureValue(
    IS_SINGPASS_ENABLED_FEATURE_KEY,
    IS_SINGPASS_ENABLED_FEATURE_KEY_FALLBACK_VALUE,
  )
}

// Whether singpass-off side effects (e.g. login alert email) should activate.
// False when SingPass is skipped (preview) even though SingPass is also
// disabled there.
export const getIsSingpassDisabledInNonPreview = ({
  gb,
}: GetIsSingpassEnabledProps): boolean => {
  if (env.NEXT_PUBLIC_DANGEROUSLY_SKIP_SINGPASS) return false
  return !gb.getFeatureValue(
    IS_SINGPASS_ENABLED_FEATURE_KEY,
    IS_SINGPASS_ENABLED_FEATURE_KEY_FALLBACK_VALUE,
  )
}
