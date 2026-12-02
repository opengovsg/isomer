import type { Exact } from "type-fest"
import type {
  AllCardProps,
  CollectionCardProps,
  ProcessedCollectionCardProps,
} from "~/interfaces/internal/CollectionCard"
import { getFormattedDate } from "~/utils/getFormattedDate"
import { getReferenceLinkHref } from "~/utils/getReferenceLinkHref"

export const processCollectionItems = (
  items: AllCardProps[],
): ProcessedCollectionCardProps[] => {
  return items.map((item) => {
    const processed: CollectionCardProps = {
      id: item.id,
      title: item.title,
      description: item.description,
      referenceLinkHref: getReferenceLinkHref(
        item.url,
        item.site.siteMapArray,
        item.site.assetsBaseUrl,
      ),
    }

    if (item.date !== undefined) {
      processed.date = item.date
      processed.formattedDate = getFormattedDate(item.date.toISOString())
    }
    if (item.plaintextTags !== undefined) {
      processed.plaintextTags = item.plaintextTags
    }
    if (item.image !== undefined) {
      processed.image = item.image
    }
    if (item.isContainNeeded) {
      processed.isContainNeeded = true
    }
    if (item.tags !== undefined) {
      processed.tags = item.tags
    }
    if (item.pillTags !== undefined) {
      processed.pillTags = item.pillTags
    }
    if (item.dateTagged !== undefined) {
      processed.dateTagged = item.dateTagged
    }
    if (item.dateFilterDisplayEntries !== undefined) {
      processed.dateFilterDisplayEntries = item.dateFilterDisplayEntries
    }

    return processed as Exact<
      ProcessedCollectionCardProps,
      ProcessedCollectionCardProps
    >
  })
}
