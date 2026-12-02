import type { JSONValue } from "@growthbook/growthbook-react"
import type { BannerProps } from "@opengovsg/design-system-react"
import { useFeatureValue } from "@growthbook/growthbook-react"
import { theme } from "@opengovsg/design-system-react"
import { BANNER_FEATURE_KEY } from "~/lib/growthbook"

export const APP_BANNER_ID = "app-banner"

export const getBannerHeightInPx = (): number => {
  return document.getElementById(APP_BANNER_ID)?.offsetHeight ?? 0
}

// `theme` is typed as Record<string, any>.
// oxlint-disable-next-line typescript/no-unsafe-member-access
const bannerVariants: unknown = theme.components?.Banner?.variants

interface BannerFeature {
  variant: NonNullable<BannerProps["variant"]>
  // Rendered as markdown
  message: string
}

const isBannerVariant = (value: unknown): value is string =>
  typeof value === "string" &&
  typeof bannerVariants === "object" &&
  bannerVariants !== null &&
  Object.hasOwn(bannerVariants, value)

const toBannerFeature = (value: JSONValue): BannerFeature | null => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null
  }
  const { message, variant } = value
  if (typeof message !== "string" || !isBannerVariant(variant)) return null
  return { message, variant }
}

export const useBanner = (): BannerFeature | null => {
  return toBannerFeature(useFeatureValue<JSONValue>(BANNER_FEATURE_KEY, null))
}
