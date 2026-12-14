import type { Node as PMNode, Schema } from "@tiptap/pm/model"
import { Fragment, Slice } from "@tiptap/pm/model"
import { Plugin, PluginKey } from "@tiptap/pm/state"

// Anchored, no nested repetition: a crafted line can't cause backtracking.
const BULLET_MARKER = /^[ \t\u00a0]*[•◦▪·\-–*][ \t\u00a0]+/
const ORDERED_MARKER =
  /^[ \t\u00a0]*(\d{1,3}|[a-z]|[ivxlcdm]{1,6})[.)][ \t\u00a0]+/i

type OrderedKind = "number" | "letter" | "roman"
type Marker =
  | { kind: "bullet"; length: number }
  | { kind: "ordered"; values: Map<OrderedKind, number>; length: number }

const ROMAN: Record<string, number> = {
  i: 1,
  v: 5,
  x: 10,
  l: 50,
  c: 100,
  d: 500,
  m: 1000,
}

const romanValue = (token: string) => {
  let total = 0
  const chars = [...token]
  chars.forEach((char, i) => {
    const value = ROMAN[char] ?? 0
    const next = ROMAN[chars[i + 1] ?? ""] ?? 0
    total += value < next ? -value : value
  })
  return total
}

const readMarker = (paragraph: PMNode): Marker | null => {
  const first = paragraph.firstChild
  if (!first?.isText || !first.text) return null

  const bullet = BULLET_MARKER.exec(first.text)
  if (bullet) return { kind: "bullet", length: bullet[0].length }

  const ordered = ORDERED_MARKER.exec(first.text)
  if (!ordered) return null
  const token = (ordered[1] ?? "").toLowerCase()
  const values = new Map<OrderedKind, number>()
  if (/^\d+$/.test(token)) values.set("number", Number(token))
  if (token.length === 1 && /[a-z]/.test(token)) {
    values.set("letter", token.charCodeAt(0) - 96)
  }
  if (/^[ivxlcdm]+$/.test(token)) values.set("roman", romanValue(token))
  return { kind: "ordered", values, length: ordered[0].length }
}

interface Run {
  ordered: boolean
  // Kinds still consistent with every line so far, mapped to [start, last].
  kinds: Map<OrderedKind, [number, number]>
  items: { node: PMNode; length: number }[]
}

const continues = (run: Run, marker: Marker) => {
  if (marker.kind === "bullet") return !run.ordered
  if (!run.ordered) return false
  const kinds = new Map<OrderedKind, [number, number]>()
  for (const [kind, [start, last]] of run.kinds) {
    if (marker.values.get(kind) === last + 1) kinds.set(kind, [start, last + 1])
  }
  if (kinds.size === 0) return false
  run.kinds = kinds
  return true
}

const startRun = (node: PMNode, marker: Marker): Run => ({
  ordered: marker.kind === "ordered",
  kinds: new Map(
    marker.kind === "ordered"
      ? [...marker.values].map(([kind, v]) => [kind, [v, v]] as const)
      : [],
  ),
  items: [{ node, length: marker.length }],
})

const toList = (run: Run, schema: Schema): PMNode => {
  const items = run.items.map(({ node, length }) =>
    schema.node("listItem", null, node.copy(node.content.cut(length))),
  )
  if (!run.ordered) return schema.node("unorderedList", null, items)
  const start = run.kinds.values().next().value?.[0] ?? 1
  return schema.node("orderedList", start > 1 ? { start } : null, items)
}

// Turns runs of 2+ marked paragraphs (- a / - b, 1. a / 2. b, a. / b.) in a
// pasted slice into lists. A break in the numbering starts a new run.
export const convertMarkerRuns = (slice: Slice, schema: Schema): Slice => {
  const out: PMNode[] = []
  let run: Run | null = null
  let converted = false
  let firstConverted = false
  let lastConverted = false

  const flush = () => {
    if (!run) return
    if (run.items.length >= 2) {
      converted = true
      if (out.length === 0) firstConverted = true
      out.push(toList(run, schema))
      lastConverted = true
    } else {
      out.push(...run.items.map(({ node }) => node))
      lastConverted = false
    }
    run = null
  }

  slice.content.forEach((node) => {
    const marker =
      node.type === schema.nodes.paragraph ? readMarker(node) : null
    if (marker && run && continues(run, marker)) {
      run.items.push({ node, length: marker.length })
      return
    }
    flush()
    if (marker) {
      run = startRun(node, marker)
      return
    }
    out.push(node)
    lastConverted = false
  })
  flush()

  if (!converted) return slice
  return new Slice(
    Fragment.from(out),
    firstConverted ? 0 : slice.openStart,
    lastConverted ? 0 : slice.openEnd,
  )
}

export const createPasteMarkerListsPlugin = () =>
  new Plugin({
    key: new PluginKey("pasteMarkerLists"),
    props: {
      transformPasted: (slice, view) =>
        // Leave content dragged around inside the editor as it is.
        view.dragging ? slice : convertMarkerRuns(slice, view.state.schema),
    },
  })
