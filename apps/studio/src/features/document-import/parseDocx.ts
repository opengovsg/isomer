import type { ParsedUnit, ParserResult, ProseNode } from "./types"
import { DocumentError } from "./errors"
import { getText } from "./types"

const MARKS_BY_TAG: Record<string, string> = {
  B: "bold",
  EM: "italic",
  I: "italic",
  S: "strike",
  STRONG: "bold",
  SUB: "subscript",
  SUP: "superscript",
  U: "underline",
}
const BLOCK_TAGS = new Set([
  "DIV",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "OL",
  "P",
  "TABLE",
  "UL",
])
const PAGE_TITLE_LEVEL = 1
const MAX_FAKE_HEADING_LENGTH = 100
// Word files are ZIPs, which list their file names as plain text. Charts and
// SmartArt have no picture that a browser can show.
const VISUAL_PARTS = /word\/(?:charts\/chart|diagrams\/data)\d*\.xml/g

const FOOTNOTE_BACKLINKS = 'a[href^="#footnote-ref"], a[href^="#endnote-ref"]'

export const parseDocx = async (file: File): Promise<ParserResult> => {
  const { default: mammoth } = await import("mammoth")
  const arrayBuffer = await file.arrayBuffer()
  const images: Blob[] = []

  const html = await mammoth
    .convertToHtml(
      { arrayBuffer },
      {
        styleMap: [
          "p[style-name='Title'] => h1:fresh",
          "p[style-name='Subtitle'] => p:fresh",
          "u => u",
        ],
        convertImage: mammoth.images.imgElement(async (image) => {
          const data = await image.readAsArrayBuffer()
          images.push(new Blob([data], { type: image.contentType }))
          return { src: String(images.length - 1) }
        }),
      },
    )
    .catch(() => {
      throw new DocumentError("cannotOpen")
    })

  // A document made this way doesn't run scripts or load images
  const { body } = new DOMParser().parseFromString(html.value, "text/html")
  body.querySelectorAll(FOOTNOTE_BACKLINKS).forEach((link) => link.remove())

  const units = toUnits(body, images)
  const visualCount = new Set(
    new TextDecoder("latin1").decode(arrayBuffer).match(VISUAL_PARTS),
  ).size

  return {
    units: withFakeHeadings(units),
    notices:
      visualCount > 0 ? [{ type: "visualsNotAdded", count: visualCount }] : [],
  }
}

const toUnits = (root: Element, images: Blob[]): ParsedUnit[] => {
  const units: ParsedUnit[] = []

  const addImages = (element: Element) => {
    const found =
      element.tagName === "IMG" ? [element] : element.querySelectorAll("img")
    for (const img of found) {
      const image = images[Number(img.getAttribute("src"))]
      const alt = img.getAttribute("alt") ?? undefined
      if (image) units.push({ type: "image", image, alt })
    }
  }

  const visit = (element: Element) => {
    const { tagName } = element
    const headingLevel = /^H([1-6])$/.exec(tagName)?.[1]

    if (tagName === "TABLE") {
      const cells = element.querySelectorAll("td, th")
      const [boxedText, ...otherCells] = cells
      if (boxedText && otherCells.length === 0) {
        Array.from(boxedText.children).forEach(visit)
        return
      }
      units.push({ type: "content", node: toTable(element) })
      addImages(element)
    } else if (tagName === "OL" || tagName === "UL") {
      units.push({ type: "content", node: toList(element) })
      addImages(element)
    } else if (tagName === "P" || headingLevel) {
      let content: ProseNode[] = []
      const flush = () => {
        const node: ProseNode = headingLevel
          ? {
              type: "heading",
              attrs: {
                level: Math.min(Number(headingLevel) + PAGE_TITLE_LEVEL, 6),
              },
              content,
            }
          : { type: "paragraph", content }
        if (getText(node).trim()) units.push({ type: "content", node })
        content = []
      }
      for (const child of element.childNodes) {
        if (
          child instanceof Element &&
          (child.tagName === "IMG" || child.querySelector("img"))
        ) {
          flush()
          addImages(child)
          content.push(...toInline(child))
        } else {
          content.push(...toInline(child))
        }
      }
      flush()
    } else {
      Array.from(element.children).forEach(visit)
    }
  }

  Array.from(root.children).forEach(visit)
  return units
}

const toInline = (node: Node, marks: ProseNode["marks"] = []): ProseNode[] => {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent
      ? [{ type: "text", text: node.textContent, marks }]
      : []
  }
  if (!(node instanceof Element)) return []
  if (node.tagName === "BR") return [{ type: "hardBreak" }]

  const mark = MARKS_BY_TAG[node.tagName]
  const href = node.tagName === "A" ? node.getAttribute("href") : null
  const ownMarks = [
    ...marks,
    ...(mark ? [{ type: mark }] : []),
    ...(href ? [{ type: "link", attrs: { href } }] : []),
  ]
  return Array.from(node.childNodes).flatMap((child) =>
    toInline(child, ownMarks),
  )
}

const toBlocks = (element: Element): ProseNode[] => {
  const blocks: ProseNode[] = []
  let inline: ProseNode[] = []
  const flush = () => {
    if (inline.length > 0) blocks.push({ type: "paragraph", content: inline })
    inline = []
  }
  for (const child of element.childNodes) {
    if (!(child instanceof Element) || !BLOCK_TAGS.has(child.tagName)) {
      inline.push(...toInline(child))
      continue
    }
    flush()
    if (child.tagName === "OL" || child.tagName === "UL") {
      blocks.push(toList(child))
    } else if (child.tagName === "TABLE") {
      child
        .querySelectorAll("td, th")
        .forEach((cell) => blocks.push(...toBlocks(cell)))
    } else {
      blocks.push({
        type: "paragraph",
        content: Array.from(child.childNodes).flatMap((node) => toInline(node)),
      })
    }
  }
  flush()
  return blocks
}

const toList = (element: Element): ProseNode => ({
  type: element.tagName === "OL" ? "orderedList" : "unorderedList",
  content: Array.from(element.children).map((item) => ({
    type: "listItem",
    content: toBlocks(item),
  })),
})

const isAllBold = (node: ProseNode): boolean =>
  node.type === "text"
    ? !node.text?.trim() ||
      (node.marks?.some(({ type }) => type === "bold") ?? false)
    : (node.content ?? []).every(isAllBold)

const toTable = (element: Element): ProseNode => {
  const rows = Array.from(element.querySelectorAll("tr")).filter(
    (row) => row.closest("table") === element,
  )
  return {
    type: "table",
    content: rows.map((row, rowIndex) => {
      const cells = Array.from(row.children).map((cell) => ({
        attrs: {
          colspan: Number(cell.getAttribute("colspan") ?? 1),
          rowspan: Number(cell.getAttribute("rowspan") ?? 1),
        },
        content: toBlocks(cell),
        isHeader: cell.tagName === "TH",
      }))
      const isBoldFirstRow =
        rowIndex === 0 && cells.every(({ content }) => content.every(isAllBold))
      return {
        type: "tableRow",
        content: cells.map(({ isHeader, ...cell }) => ({
          type: isHeader || isBoldFirstRow ? "tableHeader" : "tableCell",
          ...cell,
        })),
      }
    }),
  }
}

const withFakeHeadings = (units: ParsedUnit[]): ParsedUnit[] => {
  const hasHeadings = units.some(
    (unit) =>
      unit.type === "content" &&
      unit.node.type === "heading" &&
      Number(unit.node.attrs?.level) > 2,
  )
  if (hasHeadings) return units

  return units.map((unit) => {
    if (unit.type !== "content" || unit.node.type !== "paragraph") return unit
    const text = getText(unit.node).trim()
    const isHeading =
      text.length <= MAX_FAKE_HEADING_LENGTH &&
      isAllBold(unit.node) &&
      !/[.,;:]$/.test(text)
    return isHeading
      ? {
          type: "content",
          node: {
            type: "heading",
            attrs: { level: 3 },
            content: unit.node.content,
          },
        }
      : unit
  })
}
