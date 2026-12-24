import type { BannerProps } from "@opengovsg/design-system-react"
import { GrowthBook } from "@growthbook/growthbook"
import {
  BANNER_FEATURE_KEY,
  CREATE_PAGE_FROM_DOCUMENT_FEATURE_KEY,
  EGAZETTE_INFO_FEATURE_KEY,
  IS_AUDIT_LOG_ENABLED_FEATURE_KEY,
  IS_SINGPASS_ENABLED_FEATURE_KEY,
} from "~/lib/growthbook"

export const createMockGrowthBook = (
  forcedFeatures?: Map<string, unknown>,
): GrowthBook => {
  const gb = new GrowthBook({
    // Setting features makes the GrowthBook instance ready immediately
    features: {},
  })
  if (forcedFeatures) {
    gb.setForcedFeatures(forcedFeatures)
  }
  return gb
}

export const createBannerGbParameters = ({
  variant,
  message,
}: {
  variant: BannerProps["variant"]
  message: string
}) => {
  return [BANNER_FEATURE_KEY, { variant, message }]
}

export const createPageFromDocumentGbParameters = (enabledSites: string[]) => {
  return [CREATE_PAGE_FROM_DOCUMENT_FEATURE_KEY, { enabledSites }]
}

export const createSingpassEnabledGbParameters = (isEnabled: boolean) => {
  return [IS_SINGPASS_ENABLED_FEATURE_KEY, isEnabled]
}

export const createAuditLogEnabledGbParameters = (isEnabled: boolean) => {
  return [IS_AUDIT_LOG_ENABLED_FEATURE_KEY, isEnabled]
}

export const createEgazetteInfoGbParameters = ({
  siteId,
  gazettesCollectionId,
}: {
  siteId: string
  gazettesCollectionId: string
}) => {
  return [EGAZETTE_INFO_FEATURE_KEY, { siteId, gazettesCollectionId }]
}
