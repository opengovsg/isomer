import type { Node as PMNode, ResolvedPos } from "@tiptap/pm/model"
import type { EditorView } from "@tiptap/pm/view"
import { Fragment, Slice } from "@tiptap/pm/model"
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state"

import type { ListTypes } from "./pasteLists"

// Optional indentation, a bullet glyph (• ◦ ▪ · - – *), then whitespace.
// Anchored with no nested repetition, so crafted input can't backtrack.
const BULLET_MARKER = /^[ \t\u00a0]*[•◦▪·\-–*][ \t\u00a0]+/
// Optional indentation, then a number of up to 3 digits (so "2023." is not a
// marker) or a word of up to 6 letters ("a", "iv"), then "." or ")" and
// whitespace. Group 1 is the number, group 2 the word; whether a word is a
// letter or a roman numeral is decided later.
const ORDERED_MARKER =
  /^[ \t\u00a0]*(?:(\d{1,3})|([a-z]{1,6}))[.)][ \t\u00a0]+/i
// Canonical roman numerals up to 3999, so "iiv" or "vx" are not numerals.
const ROMAN_NUMERAL =
  /^m{0,3}(?:cm|cd|d?c{0,3})(?:xc|xl|l?x{0,3})(?:ix|iv|v?i{0,3})$/

type OrderedKind = "number" | "letter" | "roman"
// Kinds a marker could still be, mapped to the [first, latest] value seen.
type Kinds = Map<OrderedKind, [number, number]>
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
  const chars = [...token]
  return chars.reduce((total, char, i) => {
    const value = ROMAN[char] ?? 0
    const next = ROMAN[chars[i + 1] ?? ""] ?? 0
    return total + (value < next ? -value : value)
  }, 0)
}

const readMarker = (paragraph: PMNode): Marker | null => {
  const first = paragraph.firstChild
  if (!first?.isText || !first.text) return null

  const bullet = BULLET_MARKER.exec(first.text)
  if (bullet) return { kind: "bullet", length: bullet[0].length }

  const ordered = ORDERED_MARKER.exec(first.text)
  if (!ordered) return null
  const [, number, word = ""] = ordered
  const token = word.toLowerCase()
  const values = new Map<OrderedKind, number>()
  if (number) values.set("number", Number(number))
  if (token.length === 1) values.set("letter", token.charCodeAt(0) - 96)
  if (token && ROMAN_NUMERAL.test(token)) {
    values.set("roman", romanValue(token))
  }
  if (values.size === 0) return null
  return { kind: "ordered", values, length: ordered[0].length }
}

const kindsOf = (marker: Marker): Kinds =>
  new Map(
    marker.kind === "ordered"
      ? [...marker.values].map(([kind, v]) => [kind, [v, v]] as const)
      : [],
  )

// The kinds that `marker` continues by going up by one, or null if it doesn't
// continue at all. Bullets continue bullets only.
const narrowKinds = (kinds: Kinds, marker: Marker): Kinds | null => {
  if (marker.kind === "bullet") return kinds.size === 0 ? kinds : null
  const narrowed: Kinds = new Map()
  for (const [kind, [start, last]] of kinds) {
    if (marker.values.get(kind) === last + 1)
      narrowed.set(kind, [start, last + 1])
  }
  return narrowed.size > 0 ? narrowed : null
}

// Letters and roman numerals look like ordinary text ("J. Tan", "Mix. Then
// stir"), so they only count as markers in a run of 2+ adjacent lines that
// go up by one (a, b or i, ii). Numbers and bullets count on their own.
const keepWordMarkersInRuns = (markers: (Marker | null)[]) => {
  const continuesInto = (i: number, j: number) => {
    const a = markers[i]
    const b = markers[j]
    return !!a && !!b && narrowKinds(kindsOf(a), b) !== null
  }
  return markers.map((marker, i) => {
    if (marker?.kind !== "ordered" || marker.values.has("number")) return marker
    return continuesInto(i - 1, i) || continuesInto(i, i + 1) ? marker : null
  })
}

// A list being built from pasted lines. Items can hold nested lists.
interface ListDraft {
  // Empty for a bullet list.
  kinds: Kinds
  items: ItemDraft[]
}
interface ItemDraft {
  paragraph: PMNode
  lists: ListDraft[]
}

const isOrdered = (list: ListDraft) => list.kinds.size > 0

const addItem = (list: ListDraft, node: PMNode, marker: Marker) => {
  list.items.push({
    paragraph: node.copy(node.content.cut(marker.length)),
    lists: [],
  })
}

const toListItem = (item: ItemDraft, types: ListTypes): PMNode =>
  types.item.create(null, [
    item.paragraph,
    ...item.lists.map((list) => toList(list, types)),
  ])

const toList = (list: ListDraft, types: ListTypes): PMNode => {
  const items = list.items.map((item) => toListItem(item, types))
  if (!isOrdered(list)) return types.bullet.create(null, items)
  // A lone "i." could be roman 1 or the letter i (9); prefer starting at 1.
  const starts = [...list.kinds.values()].map(([start]) => start)
  const start = starts.includes(1) ? 1 : (starts[0] ?? 1)
  return types.ordered.create(start > 1 ? { start } : null, items)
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
const buildBlocks = (nodes: readonly PMNode[], types: ListTypes) => {
  const isParagraph = (node: PMNode) => node.type === types.paragraph
  const markers = keepWordMarkersInRuns(
    nodes.map((node) => (isParagraph(node) ? readMarker(node) : null)),
  )
  const blocks: (PMNode | ListDraft)[] = []
  let stack: Level[] = []

  nodes.forEach((node, i) => {
    const marker = markers[i]
    const leading = isParagraph(node)
      ? leadingWhitespace(node)
      : { width: 0, length: 0 }
    const indent = leading.width
    if (!marker) {
      const last = stack.at(-1)?.list.items.at(-1)
      const base = stack[0]?.indent ?? 0
      // An indented line with no marker under an item is a wrapped line.
      if (last && isParagraph(node) && node.content.size > 0 && indent > base) {
        last.paragraph = last.paragraph.copy(
          last.paragraph.content
            .append(Fragment.from(types.paragraph.schema.text(" ")))
            .append(node.content.cut(leading.length)),
        )
        return
      }
      stack = []
      blocks.push(node)
      return
    }

    while (stack.length > 1 && indent < (stack.at(-1)?.indent ?? 0)) {
      stack.pop()
    }
    const top = stack.at(-1)
    if (!top) {
      const list: ListDraft = { kinds: kindsOf(marker), items: [] }
      blocks.push(list)
      stack.push({ indent, list, parent: null })
      addItem(list, node, marker)
      return
    }
    const parent = top.list.items.at(-1)
    if (indent > top.indent && parent) {
      const previous = parent.lists.at(-1)
      const continued = previous && narrowKinds(previous.kinds, marker)
      const list: ListDraft =
        previous && continued
          ? Object.assign(previous, { kinds: continued })
          : { kinds: kindsOf(marker), items: [] }
      if (list !== previous) parent.lists.push(list)
      stack.push({ indent, list, parent })
      addItem(list, node, marker)
      return
    }
    if (stack.length === 1) top.indent = Math.min(top.indent, indent)
    const continued = narrowKinds(top.list.kinds, marker)
    if (continued) {
      top.list.kinds = continued
    } else {
      top.list = { kinds: kindsOf(marker), items: [] }
      if (top.parent) top.parent.lists.push(top.list)
      else blocks.push(top.list)
    }
    addItem(top.list, node, marker)
  })
  return blocks
}

const isList = (block: PMNode | ListDraft): block is ListDraft =>
  "items" in block

// Turns marked paragraphs (- a, 1. a / 2. b, a. / b.) in a pasted slice into
// lists, nested by indentation when the paste was plain text. Returns the
// same slice when nothing converts.
const convertMarkerRuns = (slice: Slice, types: ListTypes): Slice => {
  const blocks = buildBlocks(slice.content.content, types)
  if (!blocks.some(isList)) return slice
  const first = blocks[0]
  const last = blocks.at(-1)
  return new Slice(
    Fragment.from(
      blocks.map((block) => (isList(block) ? toList(block, types) : block)),
    ),
    first && isList(first) ? 0 : slice.openStart,
    last && isList(last) ? 0 : slice.openEnd,
  )
}

// One line copied from a web page, Slack or Google Docs arrives as bare
// inline content, not a paragraph. Read it as one paragraph for detection.
const asBlocks = (slice: Slice, types: ListTypes): Slice => {
  if (!slice.content.firstChild?.isInline) return slice
  const paragraph = types.paragraph.createAndFill(null, slice.content)
  return paragraph ? new Slice(Fragment.from(paragraph), 0, 0) : slice
}

// Whether the content can stand where the textblock at $pos is, e.g. not in
// a table header cell, which only holds paragraphs.
const canStandAt = ($pos: ResolvedPos, depth: number, content: Fragment) =>
  $pos
    .node(depth)
    .canReplace($pos.index(depth), $pos.indexAfter(depth), content)

// Pasting inside a list item. ProseMirror has already wrapped some lines into
// list items by this point, so read every paragraph, not just top-level ones.
// Returns null unless every line belongs to a list of one family.
const readSiblingItems = (slice: Slice, types: ListTypes) => {
  const paragraphs: PMNode[] = []
  slice.content.descendants((node) => {
    if (node.type !== types.paragraph) return true
    paragraphs.push(node)
    return false
  })
  const blocks = buildBlocks(paragraphs, types)
  if (blocks.length === 0 || !blocks.every(isList)) return null
  const lists = blocks.filter(isList)
  const [firstList] = lists
  if (!firstList) return null
  const ordered = isOrdered(firstList)
  if (lists.some((list) => isOrdered(list) !== ordered)) return null
  const items = lists.flatMap((list) =>
    list.items.map((item) => toListItem(item, types)),
  )
  return { items, ordered }
}

const listItemDepth = ($pos: ResolvedPos, types: ListTypes) => {
  for (let depth = $pos.depth; depth > 0; depth--) {
    if ($pos.node(depth).type === types.item) return depth
  }
  return null
}

// Notion-style: same-type lines join the current list as new items. Lines of
// the other type split the current list around a new list, and the rest of
// the original list keeps its numbering. The caret ends after the pasted text.
const pasteIntoList = (
  view: EditorView,
  slice: Slice,
  types: ListTypes,
): boolean => {
  const { state } = view
  const { $from, empty } = state.selection
  const depth = listItemDepth($from, types)
  if (depth === null) return false
  const pasted = readSiblingItems(slice, types)
  if (!pasted) return false

  const list = $from.node(depth - 1)
  const item = $from.node(depth)
  const index = $from.index(depth - 1)
  const inTextblock = empty && $from.depth === depth + 1
  const itemEmpty = item.childCount === 1 && item.textContent === ""
  const atItemStart =
    inTextblock &&
    !itemEmpty &&
    $from.index(depth) === 0 &&
    $from.parentOffset === 0
  const atItemEnd =
    inTextblock &&
    !itemEmpty &&
    $from.index(depth) === item.childCount - 1 &&
    $from.parentOffset === $from.parent.content.size
  const sameType = pasted.ordered === (list.type === types.ordered)
  const items = Fragment.from(pasted.items)
  const tr = state.tr
  let end: number

  if (atItemStart && sameType) {
    // Insert in front of the item rather than splitting it, which would
    // leave an empty item behind.
    const at = $from.before(depth)
    tr.insert(at, items)
    end = at + items.size
  } else if (sameType || !(itemEmpty || atItemEnd || atItemStart)) {
    // Mid-item, a list can't be split around a new one; join the current list.
    tr.replaceSelection(new Slice(items, 0, 0))
    // The pasted items follow the item the caret was in, or fill it if empty.
    const listPos = $from.before(depth - 1)
    const lastPasted = index + pasted.items.length - (itemEmpty ? 1 : 0)
    const newList = tr.doc.nodeAt(listPos)
    end = listPos + 1
    newList?.forEach((child, offset, i) => {
      if (i === lastPasted) end = listPos + 1 + offset + child.nodeSize
    })
  } else {
    const children = list.content.content
    const restFrom = atItemStart ? index : index + 1
    const before = children.slice(0, atItemEnd ? index + 1 : index)
    const after = children.slice(restFrom)
    const parts: PMNode[] = []
    if (before.length) parts.push(list.copy(Fragment.from(before)))
    const newList = (pasted.ordered ? types.ordered : types.bullet).create(
      null,
      pasted.items,
    )
    parts.push(newList)
    if (after.length) {
      const start = Number(list.attrs.start ?? 1) + restFrom
      const attrs =
        list.type === types.ordered ? { ...list.attrs, start } : list.attrs
      parts.push(list.type.create(attrs, after))
    }
    if (!canStandAt($from, depth - 2, Fragment.from(parts))) return false
    const listStart = $from.before(depth - 1)
    tr.replaceWith(listStart, $from.after(depth - 1), parts)
    const beforeSize = before.length ? (parts[0]?.nodeSize ?? 0) : 0
    end = listStart + beforeSize + newList.nodeSize
  }
  tr.setSelection(TextSelection.near(tr.doc.resolve(end), -1))
  view.dispatch(
    tr.scrollIntoView().setMeta("paste", true).setMeta("uiEvent", "paste"),
  )
  return true
}

export const markerListPlugin = (types: ListTypes) =>
  new Plugin({
    key: new PluginKey("pasteMarkerLists"),
    props: {
      transformPasted: (slice, view) => {
        // Leave content dragged around inside the editor as it is, and leave
        // pastes inside a list to handlePaste.
        if (view.dragging) return slice
        const { $from } = view.state.selection
        if (listItemDepth($from, types) !== null) return slice
        const blocks = asBlocks(slice, types)
        const converted = convertMarkerRuns(blocks, types)
        if (converted === blocks) return slice
        // Where a list can't go (a table header cell), paste as plain text.
        if (!canStandAt($from, $from.depth - 1, converted.content)) return slice
        return converted
      },
      handlePaste: (view, _event, slice) =>
        pasteIntoList(view, asBlocks(slice, types), types),
    },
  })
