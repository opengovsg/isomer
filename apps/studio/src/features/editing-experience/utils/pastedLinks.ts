import type { Mark, Slice } from "@tiptap/pm/model"
import type { Transaction } from "@tiptap/pm/state"
import type { Editor } from "@tiptap/react"
import { PLACEHOLDER_SITE_URL } from "~/constants/misc"
import { MAX_PERMALINK_LENGTH } from "~/schemas/resource"

// Officers often type a site's URL without "www." or with "http://", so those
// count as the same site.
const getSiteKey = (url: URL): string | null =>
  url.protocol === "https:" || url.protocol === "http:"
    ? url.host.replace(/^www\./, "")
    : null

const PLACEHOLDER_SITE_KEY = getSiteKey(new URL(PLACEHOLDER_SITE_URL))

const parseUrl = (url: string): URL | null => {
  try {
    return new URL(url)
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
  const url = parseUrl(href)
  if (!url) return null

  const site = siteUrl ? parseUrl(siteUrl) : null
  const siteKey = site ? getSiteKey(site) : null
  const isOwnSite =
    url.origin === studioOrigin ||
    (!!siteKey &&
      siteKey !== PLACEHOLDER_SITE_KEY &&
      getSiteKey(url) === siteKey)
  if (!isOwnSite) return null

  // A page link can't carry a query or anchor, so converting would drop it.
  if (url.search || url.hash) return null

  // The lookup ignores empty segments, so trailing slashes need no handling.
  try {
    const path = decodeURIComponent(url.pathname)
    // The lookup rejects the whole request for one over-long path, and no
    // page has a path that long, so leave it out.
    return path.length > MAX_PERMALINK_LENGTH ? null : path
  } catch {
    return null
  }
}

const getLinkHref = (mark: Mark): string | undefined => {
  const href: unknown = mark.attrs.href
  return mark.type.name === "link" && typeof href === "string"
    ? href
    : undefined
}

export const getLinkHrefs = (slice: Slice): string[] => {
  const hrefs = new Set<string>()
  slice.content.descendants((node) => {
    for (const mark of node.marks) {
      const href = getLinkHref(mark)
      if (href) hrefs.add(href)
    }
  })
  return [...hrefs]
}

export interface PastedRange {
  from: number
  to: number
}

// Follows where a paste lands and where that content moves as the editor
// changes, so a later swap only touches what was pasted. Start it in the
// paste handler, before the paste is inserted.
export const trackPastedRange = (editor: Editor) => {
  const { from, to } = editor.state.selection
  let range: PastedRange | null = null
  const follow = (transaction: Transaction) => {
    if (!range) {
      if (transaction.getMeta("uiEvent") !== "paste") return
      range = {
        from: transaction.mapping.map(from, -1),
        to: transaction.mapping.map(to, 1),
      }
      return
    }
    // Typing right at either edge isn't part of the paste.
    range = {
      from: transaction.mapping.map(range.from, 1),
      to: transaction.mapping.map(range.to, -1),
    }
  }
  // Plugins can append transactions that move content too.
  const onTransaction = ({
    transaction,
    appendedTransactions,
  }: {
    transaction: Transaction
    appendedTransactions: Transaction[]
  }) => {
    for (const tr of [transaction, ...appendedTransactions]) follow(tr)
  }
  editor.on("transaction", onTransaction)
  return {
    getRange: () => range,
    // A stopped tracker no longer follows edits, so it reports no range.
    stop: () => {
      editor.off("transaction", onTransaction)
      range = null
    },
  }
}

// Not added to history, so one undo still removes the whole paste.
export const replaceLinkHrefs = (
  editor: Editor,
  hrefs: Map<string, string>,
  range: PastedRange,
): void => {
  const { state } = editor
  const { tr } = state
  if (range.from >= range.to) return
  state.doc.nodesBetween(range.from, range.to, (node, pos) => {
    if (!node.isText) return
    const from = Math.max(pos, range.from)
    const to = Math.min(pos + node.nodeSize, range.to)
    for (const mark of node.marks) {
      const href = getLinkHref(mark)
      const next = href ? hrefs.get(href) : undefined
      if (next) {
        tr.addMark(from, to, mark.type.create({ ...mark.attrs, href: next }))
      }
    }
  })
  if (tr.docChanged) editor.view.dispatch(tr.setMeta("addToHistory", false))
}
