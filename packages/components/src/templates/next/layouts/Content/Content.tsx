import type { ContentPageSchemaType } from "~/types"
import { tv } from "~/lib/tv"
import { getBreadcrumbFromSiteMap } from "~/utils/getBreadcrumbFromSiteMap"
import { getSiderailFromSiteMap } from "~/utils/getSiderailFromSiteMap"
import { getTableOfContents } from "~/utils/getTableOfContents"
import { getTransformedPageContent } from "~/utils/getTransformedPageContent"

import { BackToTopLink } from "../../components/internal/BackToTopLink"
import { ContentPageHeader } from "../../components/internal/ContentPageHeader"
import { Siderail } from "../../components/internal/Siderail"
import {
  TableOfContents,
  TableOfContentsBar,
} from "../../components/internal/TableOfContents"
import { renderPageContent } from "../../render"
import { Skeleton } from "../Skeleton"

const createContentLayoutStyles = tv({
  slots: {
    container:
      "mx-auto grid max-w-screen-xl grid-cols-12 px-6 py-12 md:px-10 md:py-16 lg:gap-6 xl:gap-10",
    siderailContainer: "relative col-span-3 hidden lg:block",
    content:
      "col-span-12 flex flex-col gap-16 break-words lg:col-span-9 lg:mr-24",
  },
})

const compoundStyles = createContentLayoutStyles()

export const ContentLayout = ({
  site,
  page,
  layout,
  content,
}: ContentPageSchemaType) => {
  const isParentPageRoot = page.permalink.split("/").length === 2

  // Note: We do not show side rail for first-level pages
  const sideRail = !isParentPageRoot
    ? getSiderailFromSiteMap(site.siteMap, page.permalink)
    : null

  // auto-inject ids for heading level 2 blocks if does not exist
  const transformedContent = getTransformedPageContent(content)
  const tableOfContents = getTableOfContents(site, transformedContent)
  const hasTableOfContents = tableOfContents.length > 1
  // Site-wide choice: the box above the content, or the sticky bar under the
  // page header (TableOfContentsSettingsSchema).
  const isTableOfContentsBar =
    hasTableOfContents && site.tableOfContents?.display === "bar"
  const breadcrumb = getBreadcrumbFromSiteMap(
    site.siteMap,
    page.permalink.split("/").slice(1),
  )
  return (
    <Skeleton site={site} page={page} layout={layout}>
      <ContentPageHeader
        {...page.contentPageHeader}
        image={page.image}
        title={page.title}
        breadcrumb={breadcrumb}
        site={site}
        lastUpdated={page.lastModified}
      />
      {isTableOfContentsBar && <TableOfContentsBar items={tableOfContents} />}
      <div className={compoundStyles.container()}>
        <div className={compoundStyles.content()}>
          {hasTableOfContents && !isTableOfContentsBar && (
            <TableOfContents items={tableOfContents} />
          )}
          <div>
            {renderPageContent({
              content: transformedContent,
              layout,
              site,
              permalink: page.permalink,
              // ContentPageHeader above already owns the page's h1.
              headingLevel: 2,
            })}
          </div>
        </div>
        <div className={compoundStyles.siderailContainer()}>
          {sideRail && <Siderail {...sideRail} />}
          {/* Both stick to the top of the screen: keep the button's usual 2rem
              gap, but below the bar instead of underneath it. */}
          <BackToTopLink className={isTableOfContentsBar ? "top-20" : ""} />
        </div>
      </div>
    </Skeleton>
  )
}
