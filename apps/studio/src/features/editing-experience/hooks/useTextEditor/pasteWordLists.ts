import { Plugin, PluginKey } from "@tiptap/pm/state"

/*
 * Word desktop list logic adapted from @intevation/tiptap-extension-office-paste.
 * Unlike the original, every element is created in the inert parsed document
 * and nodes are moved rather than re-parsed with innerHTML, so pasted markup
 * never touches the live page.
 *
 * MIT License
 *
 * Copyright (c) 2024 Intevation
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

// Word's clipboard HTML is undocumented. The shapes handled here follow the
// paste-from-Office handling in CKEditor 5 (packages/ckeditor5-paste-from-office)
// and Tiptap issues #3751 and #3756, and are checked against the fixtures in
// __tests__/fixtures/paste/.

type ListTag = "ul" | "ol"

// Word desktop's "mso-list:l0 level2 lfo1": list id and level.
const MSO_LIST = /mso-list:\s*(l\d+)\s+level(\d+)/i
// The marker Word drew for a numbered item: "1.", "a)", "(a)", "(iv)".
// Anything else ("·", "o", "§") is a bullet.
const WORD_NUMBERED_MARKER = /^\s*\(?(\d+|[a-z]+)[.)]/i

interface WordItem {
  item: HTMLElement
  level: number
  listId: string | null
  tag: ListTag
  // The number Word showed, so a list copied from item 3 still starts at 3.
  start: number
  // The element the rebuilt list replaces; lists continue across adjacent ones.
  anchor: Element
  // Removes what's left of the item's original markup once it has moved.
  cleanUp: () => void
}

interface OpenList {
  list: HTMLElement
  level: number
}

// Rebuilds nested lists from items that arrive flat with a Word level. Each
// open list keeps its real Word level, so a jump of more than one level
// nests only one deeper and later items at that level stay siblings. Items
// are read one at a time, after the previous one has moved and cleaned up.
const nestItems = (doc: Document, items: (() => WordItem | null)[]) => {
  let stack: OpenList[] = []
  let listId: string | null = null

  for (const read of items) {
    const next = read()
    if (!next) continue
    const { item, level, tag, start, anchor } = next
    const root = stack[0]
    const continues =
      root !== undefined &&
      anchor.previousElementSibling === root.list &&
      (next.listId === listId || level > root.level)
    // The root list's id: sub-levels may carry their own.
    if (!continues) {
      stack = []
      listId = next.listId
    }

    while (stack.length > 1 && (stack.at(-1)?.level ?? 0) > level) stack.pop()
    const [only] = stack
    // A paste that started deeper (at level 2) widens to the shallower level.
    if (stack.length === 1 && only && only.level > level) only.level = level
    const top = stack.at(-1)
    const createList = () => {
      const list = doc.createElement(tag)
      if (tag === "ol" && start > 1) list.setAttribute("start", String(start))
      return list
    }
    if (!top) {
      const list = createList()
      anchor.before(list)
      stack.push({ list, level })
    } else if (level > top.level) {
      const parent = top.list.lastElementChild
      const previous = parent?.lastElementChild
      const reuse =
        previous?.tagName.toLowerCase() === tag
          ? (previous as HTMLElement)
          : null
      const list = reuse ?? createList()
      if (!reuse) parent?.append(list)
      stack.push({ list, level })
    } else if (top.list.tagName.toLowerCase() !== tag) {
      // Bullets after numbers at the same level start a list of their own.
      const list = createList()
      top.list.after(list)
      top.list = list
    }
    stack.at(-1)?.list.append(item)
    next.cleanUp()
  }
}

// Word desktop marks the hand-drawn bullet with <![if !supportLists]>, which
// parses as a comment pair. Returns the marker text and removes it.
const takeMarker = (paragraph: Element) => {
  const nodes = [...paragraph.childNodes]
  const start = nodes.findIndex(
    (n) =>
      n.nodeType === Node.COMMENT_NODE &&
      n.textContent?.includes("supportLists"),
  )
  const end = nodes.findIndex(
    (n, i) =>
      i > start &&
      n.nodeType === Node.COMMENT_NODE &&
      n.textContent?.includes("endif"),
  )
  if (start >= 0 && end > start) {
    const marker = nodes.slice(start, end + 1)
    const text = marker
      .filter((n) => n.nodeType !== Node.COMMENT_NODE)
      .map((n) => n.textContent ?? "")
      .join("")
    marker.forEach((n) => n.remove())
    return text
  }
  const ignore = paragraph.querySelector(
    '[style*="mso-list:Ignore" i], [style*="mso-list: Ignore" i]',
  )
  const text = ignore?.textContent ?? ""
  ignore?.remove()
  return text
}

const desktopItems = (doc: Document): (() => WordItem | null)[] => {
  // Numbered headings keep their heading; only Word's drawn number goes.
  for (const heading of doc.querySelectorAll(
    "h1[style], h2[style], h3[style], h4[style], h5[style], h6[style]",
  )) {
    if (MSO_LIST.test(heading.getAttribute("style") ?? "")) takeMarker(heading)
  }
  return [...doc.querySelectorAll("p[style]")].map((paragraph) => () => {
    const match = MSO_LIST.exec(paragraph.getAttribute("style") ?? "")
    if (!match) return null
    const [, id = null, levelText] = match
    const marker = takeMarker(paragraph)
    const tag: ListTag = WORD_NUMBERED_MARKER.test(marker) ? "ol" : "ul"
    const item = doc.createElement("li")
    item.append(...paragraph.childNodes)
    return {
      item,
      level: Number(levelText),
      listId: id,
      tag,
      start: Number(/^\s*(\d+)/.exec(marker)?.[1] ?? 1),
      anchor: paragraph,
      cleanUp: () => paragraph.remove(),
    }
  })
}

const isEmpty = (element: Element) =>
  element.children.length === 0 && !element.textContent?.trim()

// Word Online sends each item as its own one-item list, usually inside a
// .ListContainerWrapper div. Only empty lists and empty wrappers are removed,
// so other items and surrounding content always stay.
const onlineItems = (doc: Document): (() => WordItem | null)[] =>
  [...doc.querySelectorAll<HTMLElement>("li[data-aria-level]")].map(
    (item) => () => {
      const list = item.parentElement
      if (!list) return null
      const container = list.parentElement?.closest(".ListContainerWrapper")
      // A wrapper that also holds text stays put; only the list moves.
      const wrapper = [...(container?.childNodes ?? [])].every(
        (child) =>
          child.nodeName === "UL" ||
          child.nodeName === "OL" ||
          (child.nodeType === Node.TEXT_NODE && !child.textContent?.trim()),
      )
        ? container
        : null
      return {
        item,
        level: Number(item.getAttribute("data-aria-level")) || 1,
        listId: item.getAttribute("data-listid"),
        tag: list.tagName === "OL" ? "ol" : "ul",
        start: Number(list.getAttribute("start")) || 1,
        anchor: wrapper ?? list,
        cleanUp: () => {
          if (isEmpty(list)) list.remove()
          if (wrapper && isEmpty(wrapper)) wrapper.remove()
        },
      }
    },
  )

export const rebuildWordLists = (html: string): string => {
  const isWordDesktop =
    /mso-list:/i.test(html) && /urn:schemas-microsoft-com/i.test(html)
  const isWordOnline = /data-aria-level=/i.test(html)
  if (!isWordDesktop && !isWordOnline) return html
  // A copied table fragment would lose its rows to the HTML parser.
  if (
    /^(?:\s|<meta[^>]*>|<!--[\s\S]*?-->)*<(?:tr|td|th|tbody|thead|tfoot|caption|colgroup|col)\b/i.test(
      html,
    )
  )
    return html

  const doc = new DOMParser().parseFromString(html, "text/html")
  if (isWordDesktop) nestItems(doc, desktopItems(doc))
  else nestItems(doc, onlineItems(doc))
  // Word Online ends every paragraph with a non-breaking space.
  if (isWordOnline) doc.querySelectorAll(".EOP").forEach((eop) => eop.remove())
  return doc.documentElement.outerHTML
}

export const wordListPlugin = () =>
  new Plugin({
    key: new PluginKey("pasteWordLists"),
    props: { transformPastedHTML: (html) => rebuildWordLists(html) },
  })
