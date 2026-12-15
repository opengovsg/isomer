import type { Slice } from "@tiptap/pm/model"
import type { Editor } from "@tiptap/react"
import { chunk } from "lodash-es"
import { useRouter } from "next/router"
import { useEffect } from "react"
import { MAX_BATCH_RESOURCE_IDS } from "~/schemas/resource"
import { getReferenceLink } from "~/utils/link"
import { trpc } from "~/utils/trpc"

import {
  getLinkHrefs,
  getOwnSitePath,
  replaceLinkHrefs,
  trackPastedRange,
} from "../utils/pastedLinks"

// Turns pasted links to this site's pages into internal page links.
export const useResolvePastedLinks = (editor: Editor | null) => {
  const { query } = useRouter()
  const siteId = Number(query.siteId)
  const hasSiteId = Number.isInteger(siteId) && siteId > 0
  const utils = trpc.useUtils()

  useEffect(() => {
    if (!editor || !hasSiteId) return

    const studioOrigin = window.location.origin
    const trackers = new Set<ReturnType<typeof trackPastedRange>>()

    const resolve = async (
      hrefs: string[],
      tracker: ReturnType<typeof trackPastedRange>,
    ) => {
      // Fetched on paste so a paste made before the site config loads still
      // matches live-site links. Without it, Studio links still match.
      const config = await utils.site.getConfig
        .fetch({ id: siteId })
        .catch(() => undefined)
      const pathByHref = new Map<string, string>()
      for (const href of hrefs) {
        const path = getOwnSitePath(href, {
          studioOrigin,
          siteUrl: config?.url,
        })
        if (path) pathByHref.set(href, path)
      }

      // The lookup caps each request at MAX_BATCH_RESOURCE_IDS, so a long
      // paste is split into several requests. Each chunk swaps its own links
      // when it returns, so one failed request doesn't hold back the rest.
      const permalinks = [...new Set(pathByHref.values())]
      const lookups = chunk(permalinks, MAX_BATCH_RESOURCE_IDS).map(
        (permalinkChunk) =>
          utils.resource.getIdsByPermalinks
            .fetch({ siteId, permalinks: permalinkChunk })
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
              const range = tracker.getRange()
              if (!editor.isDestroyed && range) {
                replaceLinkHrefs(editor, referenceLinks, range)
              }
            })
            // A failed lookup leaves the links external, as they were before.
            .catch(() => undefined),
      )
      await Promise.all(lookups)
    }

    const onPaste = ({ slice }: { slice: Slice }) => {
      const hrefs = getLinkHrefs(slice)
      if (hrefs.length === 0) return

      // Only links in this paste are swapped, not matching links already in
      // the document.
      const tracker = trackPastedRange(editor)
      trackers.add(tracker)
      void resolve(hrefs, tracker).finally(() => {
        tracker.stop()
        trackers.delete(tracker)
      })
    }

    editor.on("paste", onPaste)
    return () => {
      editor.off("paste", onPaste)
      for (const tracker of trackers) tracker.stop()
      trackers.clear()
    }
  }, [editor, hasSiteId, siteId, utils])
}
