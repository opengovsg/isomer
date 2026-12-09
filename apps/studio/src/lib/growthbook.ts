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

export const IS_SINGPASS_ENABLED_FEATURE_KEY_FALLBACK_VALUE = true

// Kill switch for email OTP delivery. OFF sends the login OTP by SMS to the
// user's registered phone instead. Falls back to email if GrowthBook is down.
export const IS_EMAIL_OTP_ENABLED_FEATURE_KEY = "is-email-otp-enabled"
export const IS_EMAIL_OTP_ENABLED_FEATURE_KEY_FALLBACK_VALUE = true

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

export const getIsEmailOtpEnabled = ({
  gb,
}: GetIsSingpassEnabledProps): boolean => {
  return gb.getFeatureValue(
    IS_EMAIL_OTP_ENABLED_FEATURE_KEY,
    IS_EMAIL_OTP_ENABLED_FEATURE_KEY_FALLBACK_VALUE,
  )
}
