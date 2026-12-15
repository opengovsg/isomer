import type {
  IsomerComponent,
  IsomerSiteProps,
} from "@opengovsg/isomer-components"
import { getTableOfContents } from "@opengovsg/isomer-components"

// Layouts that show a table of contents. Collection and Article pages have
// none, so the site-wide setting does not change them.
export const TABLE_OF_CONTENTS_LAYOUTS: readonly string[] = [
  "content",
  "index",
  "database",
]

// Same rule as the layouts: the table of contents shows from 2 entries.
export const MIN_TABLE_OF_CONTENTS_ENTRIES = 2

// getTableOfContents only reads the site to build link hrefs inside headings,
// which the plain-text entries used here never need.
const TEXT_ONLY_SITE = { siteMapArray: [] } as unknown as IsomerSiteProps

export const getTableOfContentsEntries = (
  content: IsomerComponent[],
): ReturnType<typeof getTableOfContents> =>
  getTableOfContents(TEXT_ONLY_SITE, content)

// Whether a page shows a table of contents on the live site.
export const getHasTableOfContents = (
  layout: string,
  content: IsomerComponent[],
): boolean =>
  TABLE_OF_CONTENTS_LAYOUTS.includes(layout) &&
  getTableOfContentsEntries(content).length >= MIN_TABLE_OF_CONTENTS_ENTRIES
