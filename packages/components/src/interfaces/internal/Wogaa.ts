import type { IsomerPageLayoutType, IsomerSiteProps } from "~/types"

export interface WogaaProps {
  environment: IsomerSiteProps["environment"]
}

export interface WogaaSentimentTriggerProps {
  site: Pick<
    IsomerSiteProps,
    | "enableSentimentAutoTrigger"
    | "url"
    | "footerItems"
    | "siteMapArray"
    | "assetsBaseUrl"
  >
  layout: IsomerPageLayoutType
  permalink: string
}

export interface WogaaSentimentTriggerClientProps {
  // Used to avoid counting a reload of the same page as a new page
  permalink: string
  // Whether this page may open the pop-up automatically. All pages still
  // listen for ratings so the limits below take them into account.
  isAutoTriggerPage: boolean
  delayMs: number
  // Fraction of the page (0 to 1) the visitor must scroll through
  scrollDepthThreshold: number
  // Most times the pop-up is opened automatically per day, across tabs
  maxAsks: number
  // Content or article pages that must be viewed between two asks
  pagesBetweenAsks: number
}
