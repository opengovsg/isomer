import type { WogaaSentimentTriggerProps } from "~/interfaces"
import { getReferenceLinkHref } from "~/utils/getReferenceLinkHref"
import { isSentimentAutoTriggerEligible } from "~/utils/isSentimentAutoTriggerEligible"

import { WogaaSentimentTriggerClient } from "./WogaaSentimentTriggerClient"

const SENTIMENT_TRIGGER_DELAY_MS = 60_000
const SENTIMENT_TRIGGER_SCROLL_DEPTH = 0.75
const SENTIMENT_MAX_ASKS_PER_DAY = 2
// TODO: tune once we know typical pages per visit from WOGAA
const SENTIMENT_PAGES_BETWEEN_ASKS = 3

// Opens the WOGAA Sentiments pop-up on content and article pages after 75%
// scroll depth or 60 seconds, whichever comes first. It stops once the visitor
// has rated, and asks at most twice a day with at least 3 content pages in
// between, counted across tabs.
// Only runs on sites built with NEXT_PUBLIC_ISOMER_ENABLE_SENTIMENT_AUTO_TRIGGER
// set to "true". Sites without Sentiments activated on WOGAA are unaffected, as
// `wogaaCustom.sentiments` is then unavailable and nothing is shown.
export const WogaaSentimentTrigger = ({
  site,
  layout,
  permalink,
}: WogaaSentimentTriggerProps) => {
  const {
    enableSentimentAutoTrigger,
    url,
    footerItems,
    siteMapArray,
    assetsBaseUrl,
  } = site

  if (!enableSentimentAutoTrigger) {
    return null
  }

  const getFooterPageHrefs = () =>
    [
      footerItems.privacyStatementLink,
      footerItems.termsOfUseLink,
      footerItems.contactUsLink,
      footerItems.feedbackFormLink,
    ].map((link) => getReferenceLinkHref(link, siteMapArray, assetsBaseUrl))

  const isAutoTriggerPage = isSentimentAutoTriggerEligible({
    siteUrl: url,
    layout,
    permalink,
    getFooterPageHrefs,
  })

  return (
    // Keyed by permalink so timers and scroll tracking reset on client-side
    // navigation, and each new page is counted as a page view
    <WogaaSentimentTriggerClient
      key={permalink}
      permalink={permalink}
      isAutoTriggerPage={isAutoTriggerPage}
      delayMs={SENTIMENT_TRIGGER_DELAY_MS}
      scrollDepthThreshold={SENTIMENT_TRIGGER_SCROLL_DEPTH}
      maxAsks={SENTIMENT_MAX_ASKS_PER_DAY}
      pagesBetweenAsks={SENTIMENT_PAGES_BETWEEN_ASKS}
    />
  )
}
