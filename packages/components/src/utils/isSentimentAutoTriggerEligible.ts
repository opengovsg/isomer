import type { IsomerPageLayoutType } from "~/types"
import { ISOMER_PAGE_LAYOUTS } from "~/types/constants"

// Only pages that usually hold the main content get the automatic WOGAA
// Sentiments pop-up. Everything else (homepage, index, collection, database,
// search, etc.) keeps the default manual trigger via the WOGAA widget.
const AUTO_TRIGGER_LAYOUTS: readonly IsomerPageLayoutType[] = [
  ISOMER_PAGE_LAYOUTS.Content,
  ISOMER_PAGE_LAYOUTS.Article,
]

const normalisePath = (path: string) => {
  const trimmed = path.replace(/\/+$/, "")
  return trimmed === "" ? "/" : trimmed
}

const getHostname = (url: URL) => url.hostname.replace(/^www\./, "")

// Returns the normalised path of `href` if it points at a page on this site
// (relative path or a full URL on the site's own domain), otherwise undefined
const getSitePath = (href: string, siteUrl: string) => {
  try {
    const site = new URL(siteUrl)
    const target = new URL(href, site)

    if (getHostname(target) !== getHostname(site)) {
      return undefined
    }

    return normalisePath(target.pathname)
  } catch {
    return undefined
  }
}

interface IsSentimentAutoTriggerEligibleParams {
  // Used to recognise footer links written as full URLs on this site
  siteUrl: string
  layout: IsomerPageLayoutType
  permalink: string
  // Resolves the hrefs of the footer pages (privacy, terms of use, contact us,
  // feedback). These pages use the content layout, but visitors usually reach
  // them for admin reasons rather than to read content, so they keep WOGAA's
  // manual trigger like the homepage and index pages.
  // Lazy so the links are only resolved for pages that could be eligible.
  getFooterPageHrefs: () => (string | undefined)[]
}

export const isSentimentAutoTriggerEligible = ({
  siteUrl,
  layout,
  permalink,
  getFooterPageHrefs,
}: IsSentimentAutoTriggerEligibleParams) => {
  if (!AUTO_TRIGGER_LAYOUTS.includes(layout)) {
    return false
  }

  const currentPath = normalisePath(permalink)

  const isFooterPage = getFooterPageHrefs().some(
    (href) => href !== undefined && getSitePath(href, siteUrl) === currentPath,
  )

  return !isFooterPage
}
