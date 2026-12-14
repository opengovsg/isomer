import type { Node as PMNode, ResolvedPos, Schema } from "@tiptap/pm/model"
import type { EditorView } from "@tiptap/pm/view"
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
  // A lone "i." could be roman 1 or the letter i (9); prefer starting at 1.
  const starts = [...run.kinds.values()].map(([start]) => start)
  const start = starts.includes(1) ? 1 : (starts[0] ?? 1)
  return schema.node("orderedList", start > 1 ? { start } : null, items)
}

// Turns marked paragraphs (- a, 1. a / 2. b, a. / b.) in a pasted slice into
// lists. A break in the numbering starts a new list.
export const convertMarkerRuns = (slice: Slice, schema: Schema): Slice => {
  const out: PMNode[] = []
  let run: Run | null = null
  let converted = false
  let firstConverted = false
  let lastConverted = false

  const flush = () => {
    if (!run) return
    converted = true
    if (out.length === 0) firstConverted = true
    out.push(toList(run, schema))
    lastConverted = true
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

// Pasting inside a list item. ProseMirror has already wrapped some lines into
// list items by this point, so read every paragraph, not just top-level ones.
// Returns null unless every line has a marker of the same family.
const readSiblingItems = (slice: Slice, schema: Schema) => {
  const items: PMNode[] = []
  const families = new Set<boolean>()
  let allMarked = true
  slice.content.descendants((node) => {
    if (!allMarked) return false
    if (node.type !== schema.nodes.paragraph) return true
    const marker = readMarker(node)
    if (!marker) {
      allMarked = false
      return false
    }
    families.add(marker.kind === "ordered")
    items.push(
      schema.node("listItem", null, node.copy(node.content.cut(marker.length))),
    )
    return false
  })
  if (!allMarked || items.length === 0 || families.size !== 1) return null
  return { items, ordered: [...families][0] === true }
}

const listItemDepth = ($pos: ResolvedPos) => {
  for (let depth = $pos.depth; depth > 0; depth--) {
    if ($pos.node(depth).type.name === "listItem") return depth
  }
  return null
}

// Notion-style: same-type lines join the current list as new items. Lines of
// the other type split the current list around a new list, and the rest of
// the original list keeps its numbering.
const pasteIntoList = (view: EditorView, slice: Slice): boolean => {
  const { state } = view
  const { $from, empty } = state.selection
  const depth = listItemDepth($from)
  if (depth === null) return false
  const pasted = readSiblingItems(slice, state.schema)
  if (!pasted) return false

  const list = $from.node(depth - 1)
  const item = $from.node(depth)
  const itemEmpty = item.childCount === 1 && item.textContent === ""
  const atItemEnd =
    $from.depth === depth + 1 &&
    $from.index(depth) === item.childCount - 1 &&
    $from.parentOffset === $from.parent.content.size
  const sameType = pasted.ordered === (list.type.name === "orderedList")
  const tr = state.tr
  // Mid-item, a list can't be split around a new one; join the current list.
  if (sameType || !empty || (!itemEmpty && !atItemEnd)) {
    tr.replaceSelection(new Slice(Fragment.from(pasted.items), 0, 0))
  } else {
    const items: PMNode[] = []
    list.forEach((child) => items.push(child))
    const index = $from.index(depth - 1)
    const before = items.slice(0, itemEmpty ? index : index + 1)
    const after = items.slice(index + 1)
    const parts: PMNode[] = []
    if (before.length) parts.push(list.copy(Fragment.from(before)))
    parts.push(
      state.schema.node(
        pasted.ordered ? "orderedList" : "unorderedList",
        null,
        pasted.items,
      ),
    )
    if (after.length) {
      const start = Number(list.attrs.start ?? 1) + index + 1
      parts.push(
        list.type.create(
          list.type.name === "orderedList"
            ? { ...list.attrs, start }
            : list.attrs,
          after,
        ),
      )
    }
    tr.replaceWith($from.before(depth - 1), $from.after(depth - 1), parts)
  }
  view.dispatch(tr.scrollIntoView().setMeta("paste", true))
  return true
}

export const createPasteMarkerListsPlugin = () =>
  new Plugin({
    key: new PluginKey("pasteMarkerLists"),
    props: {
      transformPasted: (slice, view) => {
        // Leave content dragged around inside the editor as it is, and leave
        // pastes inside a list to handlePaste.
        if (
          view.dragging ||
          listItemDepth(view.state.selection.$from) !== null
        ) {
          return slice
        }
        return convertMarkerRuns(slice, view.state.schema)
      },
      handlePaste: (view, _event, slice) => pasteIntoList(view, slice),
    },
  })
