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

// A list being built from pasted lines. Items can hold nested lists.
interface ListDraft {
  ordered: boolean
  // Kinds still consistent with every item so far, mapped to [start, last].
  kinds: Map<OrderedKind, [number, number]>
  items: ItemDraft[]
}
interface ItemDraft {
  paragraph: PMNode
  lists: ListDraft[]
}
const continues = (list: ListDraft, marker: Marker) => {
  if (marker.kind === "bullet") return !list.ordered
  if (!list.ordered) return false
  const kinds = new Map<OrderedKind, [number, number]>()
  for (const [kind, [start, last]] of list.kinds) {
    if (marker.values.get(kind) === last + 1) kinds.set(kind, [start, last + 1])
  }
  if (kinds.size === 0) return false
  list.kinds = kinds
  return true
}

const startList = (marker: Marker): ListDraft => ({
  ordered: marker.kind === "ordered",
  kinds: new Map(
    marker.kind === "ordered"
      ? [...marker.values].map(([kind, v]) => [kind, [v, v]] as const)
      : [],
  ),
  items: [],
})

const addItem = (list: ListDraft, node: PMNode, marker: Marker) => {
  list.items.push({
    paragraph: node.copy(node.content.cut(marker.length)),
    lists: [],
  })
}

const toListItem = (item: ItemDraft, schema: Schema): PMNode =>
  schema.node("listItem", null, [
    item.paragraph,
    ...item.lists.map((list) => toList(list, schema)),
  ])

const toList = (list: ListDraft, schema: Schema): PMNode => {
  const items = list.items.map((item) => toListItem(item, schema))
  if (!list.ordered) return schema.node("unorderedList", null, items)
  // A lone "i." could be roman 1 or the letter i (9); prefer starting at 1.
  const starts = [...list.kinds.values()].map(([start]) => start)
  const start = starts.includes(1) ? 1 : (starts[0] ?? 1)
  return schema.node("orderedList", start > 1 ? { start } : null, items)
}

// Leading whitespace of a plain-text paste survives parsing (ProseMirror
// parses text pastes with preserveWhitespace), so it can be read here. HTML
// pastes have it collapsed, so they stay flat. A tab counts as 4 spaces.
const leadingWhitespace = (paragraph: PMNode) => {
  let width = 0
  let length = 0
  for (const char of paragraph.textContent) {
    if (char === "\t") width += 4
    else if (char === " " || char === "\u00a0") width += 1
    else break
    length += 1
  }
  return { width, length }
}

interface Level {
  indent: number
  list: ListDraft
  parent: ItemDraft | null
}

// Groups pasted lines into lists. More indent than the line above opens one
// deeper level (never more, so there are no gaps); less indent closes levels.
// A break in a level's numbering starts a new list at that level.
const buildBlocks = (nodes: PMNode[], schema: Schema) => {
  const blocks: (PMNode | ListDraft)[] = []
  let stack: Level[] = []

  for (const node of nodes) {
    const isParagraph = node.type === schema.nodes.paragraph
    const marker = isParagraph ? readMarker(node) : null
    const leading = isParagraph
      ? leadingWhitespace(node)
      : { width: 0, length: 0 }
    const indent = leading.width
    if (!marker) {
      const last = stack.at(-1)?.list.items.at(-1)
      const base = stack[0]?.indent ?? 0
      // An indented line with no marker under an item is a wrapped line.
      if (last && isParagraph && node.content.size > 0 && indent > base) {
        last.paragraph = last.paragraph.copy(
          last.paragraph.content
            .append(Fragment.from(schema.text(" ")))
            .append(node.content.cut(leading.length)),
        )
        continue
      }
      stack = []
      blocks.push(node)
      continue
    }

    while (stack.length > 1 && indent < (stack.at(-1)?.indent ?? 0)) {
      stack.pop()
    }
    const top = stack.at(-1)
    if (!top) {
      const list = startList(marker)
      blocks.push(list)
      stack.push({ indent, list, parent: null })
      addItem(list, node, marker)
      continue
    }
    const parent = top.list.items.at(-1)
    if (indent > top.indent && parent) {
      const previous = parent.lists.at(-1)
      const list =
        previous && continues(previous, marker) ? previous : startList(marker)
      if (list !== previous) parent.lists.push(list)
      stack.push({ indent, list, parent })
      addItem(list, node, marker)
      continue
    }
    if (stack.length === 1) top.indent = Math.min(top.indent, indent)
    if (!continues(top.list, marker)) {
      top.list = startList(marker)
      if (top.parent) top.parent.lists.push(top.list)
      else blocks.push(top.list)
    }
    addItem(top.list, node, marker)
  }
  return blocks
}

const isList = (block: PMNode | ListDraft): block is ListDraft =>
  "items" in block

// Turns marked paragraphs (- a, 1. a / 2. b, a. / b.) in a pasted slice into
// lists, nested by indentation when the paste was plain text.
export const convertMarkerRuns = (slice: Slice, schema: Schema): Slice => {
  const nodes: PMNode[] = []
  slice.content.forEach((node) => nodes.push(node))
  const blocks = buildBlocks(nodes, schema)
  if (!blocks.some(isList)) return slice
  const first = blocks[0]
  const last = blocks.at(-1)
  return new Slice(
    Fragment.from(
      blocks.map((block) => (isList(block) ? toList(block, schema) : block)),
    ),
    first && isList(first) ? 0 : slice.openStart,
    last && isList(last) ? 0 : slice.openEnd,
  )
}

// Pasting inside a list item. ProseMirror has already wrapped some lines into
// list items by this point, so read every paragraph, not just top-level ones.
// Returns null unless every line belongs to a list of one family.
const readSiblingItems = (slice: Slice, schema: Schema) => {
  const paragraphs: PMNode[] = []
  slice.content.descendants((node) => {
    if (node.type !== schema.nodes.paragraph) return true
    paragraphs.push(node)
    return false
  })
  const blocks = buildBlocks(paragraphs, schema)
  if (blocks.length === 0 || !blocks.every(isList)) return null
  const lists = blocks.filter(isList)
  const ordered = lists[0]?.ordered === true
  if (lists.some((list) => list.ordered !== ordered)) return null
  const items = lists.flatMap((list) =>
    list.items.map((item) => toListItem(item, schema)),
  )
  return { items, ordered }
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
        if (view.dragging) return slice
        if (listItemDepth(view.state.selection.$from) !== null) return slice
        return convertMarkerRuns(slice, view.state.schema)
      },
      handlePaste: (view, _event, slice) => pasteIntoList(view, slice),
    },
  })
