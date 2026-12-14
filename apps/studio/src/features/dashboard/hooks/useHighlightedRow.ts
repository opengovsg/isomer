import { useRouter } from "next/router"
import { useEffect, useState } from "react"
import { HIGHLIGHT_QUERY_PARAM } from "~/utils/resource"
import { trpc } from "~/utils/trpc"

interface UseHighlightedRowArgs {
  siteId: number
  parentId?: number
  pageSize: number
}

// Highlights the row a "Show in folder" link points at, and finds the table
// page that holds it.
export const useHighlightedRow = ({
  siteId,
  parentId,
  pageSize,
}: UseHighlightedRowArgs) => {
  const router = useRouter()
  const [highlight, setHighlight] = useState(() => {
    const resourceId = router.query[HIGHLIGHT_QUERY_PARAM]
    return typeof resourceId === "string" ? { resourceId, parentId } : null
  })

  // The table component stays mounted across folders, so drop the highlight
  // once the editor leaves the folder it was opened in
  const highlightedId =
    highlight && highlight.parentId === parentId ? highlight.resourceId : null

  // Strip the param so a refresh doesn't highlight the row again
  useEffect(() => {
    if (!(HIGHLIGHT_QUERY_PARAM in router.query)) {
      return
    }

    const { [HIGHLIGHT_QUERY_PARAM]: _, ...query } = router.query
    void router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
    })
  }, [router])

  useEffect(() => {
    if (!highlightedId) {
      return
    }

    const clearHighlight = () => setHighlight(null)
    document.addEventListener("pointerdown", clearHighlight, { once: true })
    return () => document.removeEventListener("pointerdown", clearHighlight)
  }, [highlightedId])

  const { data: position, isLoading: isLocating } =
    trpc.resource.getPositionInParent.useQuery(
      { siteId, parentId, resourceId: highlightedId ?? "" },
      { enabled: !!highlightedId },
    )

  return {
    highlightedId,
    isLocating,
    pageIndex: Math.floor((position ?? 0) / pageSize),
  }
}
