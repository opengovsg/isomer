import type { JSONValue } from "@growthbook/growthbook-react"
import type { BannerProps } from "@opengovsg/design-system-react"
import { useFeatureValue } from "@growthbook/growthbook-react"
import { BANNER_FEATURE_KEY } from "~/lib/growthbook"

export const APP_BANNER_ID = "app-banner"

export const getBannerHeightInPx = (): number => {
  return document.getElementById(APP_BANNER_ID)?.offsetHeight ?? 0
}

// BannerProps["variant"] is a responsive string. These are the variants the
// design-system theme actually styles.
const BANNER_VARIANTS = ["info", "warn", "error"] as const

type BannerVariant = (typeof BANNER_VARIANTS)[number]

interface BannerFeature {
  variant: NonNullable<BannerProps["variant"]>
  // Rendered as markdown
  message: string
}

const isBannerVariant = (value: unknown): value is BannerVariant =>
  typeof value === "string" &&
  BANNER_VARIANTS.some((variant) => variant === value)

const isBannerFeature = (value: JSONValue): value is BannerFeature => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false
  }
  return typeof value.message === "string" && isBannerVariant(value.variant)
}

export const useBanner = (): BannerFeature | null => {
  const value = useFeatureValue<JSONValue>(BANNER_FEATURE_KEY, null)
  if (!isBannerFeature(value)) return null
  return { message: value.message, variant: value.variant }
}
