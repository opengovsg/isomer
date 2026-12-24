import type { ReviewItem } from "~/schemas/ai"
import { sumBy } from "lodash-es"

export const getReviewItemsKey = (pageId: number | string) =>
  `document-page-review-${pageId}`

export const saveReviewItems = (pageId: string, items: ReviewItem[]) => {
  const count = sumBy(items, (item) =>
    item.type === "visualsNotAdded" ? item.count : 0,
  )
  const merged: ReviewItem[] = [
    ...items.filter(({ type }) => type !== "visualsNotAdded"),
    ...(count > 0 ? [{ type: "visualsNotAdded" as const, count }] : []),
  ]
  if (merged.length === 0) return
  try {
    window.localStorage.setItem(
      getReviewItemsKey(pageId),
      JSON.stringify(merged),
    )
  } catch {
    // Storage can be full or blocked. The page itself is fine without this.
  }
}
