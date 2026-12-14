import type { Slice } from "@tiptap/pm/model"
import type { Editor } from "@tiptap/react"

// New sites are created with this placeholder as their live URL.
export const PLACEHOLDER_SITE_URL = "https://www.isomer.gov.sg"

const getOrigin = (url: string): string | null => {
  try {
    return new URL(url).origin
  } catch {
    return null
  }
}

// The site path a pasted href points at, when it's on Studio (preview copies)
// or this site's own live URL (e.g. links copied from Word).
export const getOwnSitePath = (
  href: string,
  { studioOrigin, siteUrl }: { studioOrigin: string; siteUrl?: string },
): string | null => {
  const origin = getOrigin(href)
  if (!origin) return null

  const siteOrigin = siteUrl ? getOrigin(siteUrl) : null
  const isOwnSite =
    origin === studioOrigin ||
    (origin === siteOrigin && siteOrigin !== getOrigin(PLACEHOLDER_SITE_URL))
  if (!isOwnSite) return null

  try {
    const path = decodeURIComponent(new URL(href).pathname)
    return path.length > 1 ? path.replace(/\/+$/, "") : path
  } catch {
    return null
  }
}

export const getLinkHrefs = (slice: Slice): string[] => {
  const hrefs = new Set<string>()
  slice.content.descendants((node) => {
    for (const mark of node.marks) {
      const href: unknown = mark.attrs.href
      if (mark.type.name === "link" && typeof href === "string") hrefs.add(href)
    }
  })
  return [...hrefs]
}

// Not added to history, so one undo still removes the whole paste.
export const replaceLinkHrefs = (
  editor: Editor,
  hrefs: Map<string, string>,
): void => {
  const { state } = editor
  const { tr } = state
  state.doc.descendants((node, pos) => {
    if (!node.isText) return
    for (const mark of node.marks) {
      const href: unknown = mark.attrs.href
      const next =
        mark.type.name === "link" && typeof href === "string"
          ? hrefs.get(href)
          : undefined
      if (next) {
        tr.addMark(
          pos,
          pos + node.nodeSize,
          mark.type.create({ ...mark.attrs, href: next }),
        )
      }
    }
  })
  if (tr.docChanged) editor.view.dispatch(tr.setMeta("addToHistory", false))
}
