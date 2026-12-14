import type { Slice } from "@tiptap/pm/model"
import type { Editor } from "@tiptap/react"
import { useRouter } from "next/router"
import { useEffect } from "react"
import { MAX_BATCH_RESOURCE_IDS } from "~/schemas/resource"
import { getReferenceLink } from "~/utils/link"
import { trpc } from "~/utils/trpc"

import {
  getLinkHrefs,
  getOwnSitePath,
  replaceLinkHrefs,
} from "../utils/pastedLinks"

// Turns pasted links to this site's pages into internal page links.
export const useResolvePastedLinks = (editor: Editor | null) => {
  const { query } = useRouter()
  const siteId = Number(query.siteId)
  const hasSiteId = Number.isInteger(siteId) && siteId > 0
  const utils = trpc.useUtils()
  const { data: config } = trpc.site.getConfig.useQuery(
    { id: siteId },
    { enabled: hasSiteId },
  )
  const siteUrl = config?.url

  useEffect(() => {
    if (!editor || !hasSiteId) return

    const studioOrigin = window.location.origin
    const onPaste = ({ slice }: { slice: Slice }) => {
      const pathByHref = new Map<string, string>()
      for (const href of getLinkHrefs(slice)) {
        const path = getOwnSitePath(href, { studioOrigin, siteUrl })
        if (path) pathByHref.set(href, path)
      }
      if (pathByHref.size === 0) return

      const permalinks = [...new Set(pathByHref.values())].slice(
        0,
        MAX_BATCH_RESOURCE_IDS,
      )
      utils.resource.getIdsByPermalinks
        .fetch({ siteId, permalinks })
        .then((ids) => {
          const referenceLinks = new Map<string, string>()
          for (const [href, path] of pathByHref) {
            const id = ids[path]
            if (id === undefined || id === null) continue
            referenceLinks.set(
              href,
              getReferenceLink({
                siteId: String(siteId),
                resourceId: String(id),
              }),
            )
          }
          if (!editor.isDestroyed) replaceLinkHrefs(editor, referenceLinks)
        })
        // A failed lookup leaves the links external, as they were before.
        .catch(() => undefined)
    }

    editor.on("paste", onPaste)
    return () => {
      editor.off("paste", onPaste)
    }
  }, [editor, hasSiteId, siteId, siteUrl, utils])
}
