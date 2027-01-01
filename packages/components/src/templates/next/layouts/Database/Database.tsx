import type { DatabasePageSchemaType } from "~/types"
import { tv } from "~/lib/tv"
import { getBreadcrumbFromSiteMap } from "~/utils/getBreadcrumbFromSiteMap"
import { getTableOfContents } from "~/utils/getTableOfContents"
import { getTransformedPageContent } from "~/utils/getTransformedPageContent"

import { ContentPageHeader } from "../../components/internal/ContentPageHeader"
import { SearchableTable } from "../../components/internal/SearchableTable"
import {
  TableOfContents,
  TableOfContentsBar,
} from "../../components/internal/TableOfContents"
import { renderPageContent } from "../../render"
import { Skeleton } from "../Skeleton"

const createDatabaseLayoutStyles = tv({
  slots: {
    container:
      "mx-auto grid max-w-screen-xl grid-cols-12 px-6 py-12 md:px-10 md:py-16 lg:gap-6 xl:gap-10",
    content: "col-span-12 flex max-w-[54rem] flex-col gap-16 break-words",
    table: "col-span-12 [&:not(:first-child)]:mt-14",
  },
})

const compoundStyles = createDatabaseLayoutStyles()

export const DatabaseLayout = ({
  site,
  page,
  layout,
  content,
}: DatabasePageSchemaType) => {
  const breadcrumb = getBreadcrumbFromSiteMap(
    site.siteMap,
    page.permalink.split("/").slice(1),
  )
  // auto-inject ids for heading level 2 blocks if does not exist
  const transformedContent = getTransformedPageContent(content)
  const tableOfContents = getTableOfContents(site, transformedContent)
  const hasTableOfContents = tableOfContents.length > 1
  // Site-wide choice: the box above the content, or the sticky bar under the
  // page header (TableOfContentsSettingsSchema).
  const isTableOfContentsBar = site.tableOfContents?.display === "bar"

  return (
    <Skeleton site={site} page={page} layout={layout}>
      <ContentPageHeader
        {...page.contentPageHeader}
        title={page.title}
        breadcrumb={breadcrumb}
        site={site}
        lastUpdated={page.lastModified}
      />
      {hasTableOfContents && isTableOfContentsBar && (
        <TableOfContentsBar items={tableOfContents} />
      )}
      <div className={compoundStyles.container()}>
        {transformedContent.length > 0 && (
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
        )}

        <div className={compoundStyles.table()}>
          <SearchableTable {...page.database} />
        </div>
      </div>
    </Skeleton>
  )
}
