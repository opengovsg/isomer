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

type ListTag = "ul" | "ol"

const MSO_LIST = /mso-list:\s*(l\d+)\s+level(\d+)/i
const ORDERED_MARKER = /^\s*(\d+|[a-z]+)[.)]/i

// Rebuilds nested lists from items that arrive flat with a level number.
// A jump of more than one level is clamped to the next level down.
class ListBuilder {
  private stack: HTMLElement[] = []
  constructor(private doc: Document) {}

  get top() {
    return this.stack[0]
  }

  reset() {
    this.stack = []
  }

  add(item: HTMLElement, level: number, tag: ListTag, before: Element) {
    while (this.stack.length > Math.max(level, 1)) this.stack.pop()
    if (this.stack.length < level || this.stack.length === 0) {
      const list = this.doc.createElement(tag)
      const parent = this.stack.at(-1)
      if (parent) (parent.lastElementChild ?? parent).append(list)
      else before.before(list)
      this.stack.push(list)
    }
    this.stack.at(-1)?.append(item)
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
  const ignore = paragraph.querySelector('[style*="mso-list:Ignore" i]')
  const text = ignore?.textContent ?? ""
  ignore?.remove()
  return text
}

const rebuildWordDesktopLists = (doc: Document) => {
  const lists = new ListBuilder(doc)
  let listId: string | undefined

  for (const paragraph of doc.querySelectorAll("p[style]")) {
    const match = MSO_LIST.exec(paragraph.getAttribute("style") ?? "")
    if (!match) continue
    const [, id, levelText] = match
    const level = Number(levelText)
    const continuesList =
      lists.top !== undefined &&
      paragraph.previousElementSibling === lists.top &&
      (id === listId || level > 1)
    if (!continuesList) lists.reset()
    listId = id

    const tag: ListTag = ORDERED_MARKER.test(takeMarker(paragraph))
      ? "ol"
      : "ul"
    const item = doc.createElement("li")
    item.append(...paragraph.childNodes)
    lists.add(item, level, tag, paragraph)
    paragraph.remove()
  }
}

// Word Online sends each item as its own one-item list inside a wrapper div.
const mergeWordOnlineLists = (doc: Document) => {
  const lists = new ListBuilder(doc)
  let listId: string | null = null

  for (const item of doc.querySelectorAll<HTMLElement>("li[data-aria-level]")) {
    const list = item.parentElement
    const wrapper = list?.parentElement
    if (!list || !wrapper) continue
    const level = Number(item.getAttribute("data-aria-level")) || 1
    const id = item.getAttribute("data-listid")
    const continuesList =
      lists.top !== undefined &&
      wrapper.previousElementSibling === lists.top &&
      (id === listId || level > 1)
    if (!continuesList) lists.reset()
    listId = id

    const tag: ListTag = list.tagName === "OL" ? "ol" : "ul"
    lists.add(item, level, tag, wrapper)
    wrapper.remove()
  }
  // Word Online ends every paragraph with a non-breaking space.
  doc.querySelectorAll(".EOP").forEach((eop) => eop.remove())
}

export const normalisePastedHtml = (html: string): string => {
  const isWordDesktop =
    /mso-list:/i.test(html) && /urn:schemas-microsoft-com/i.test(html)
  const isWordOnline = /data-aria-level=/i.test(html)
  if (!isWordDesktop && !isWordOnline) return html

  const doc = new DOMParser().parseFromString(html, "text/html")
  if (isWordDesktop) rebuildWordDesktopLists(doc)
  if (isWordOnline) mergeWordOnlineLists(doc)
  return doc.documentElement.outerHTML
}

export const wordListPlugin = () =>
  new Plugin({
    key: new PluginKey("pasteWordLists"),
    props: { transformPastedHTML: (html) => normalisePastedHtml(html) },
  })
