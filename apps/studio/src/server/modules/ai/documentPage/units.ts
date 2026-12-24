import type {
  IsomerComponent,
  ProseContent,
  TextProps,
} from "@opengovsg/isomer-components"
import type { DocumentUnit } from "~/schemas/ai"
import { getComponentSchema } from "@opengovsg/isomer-components"
import { TRPCError } from "@trpc/server"
import {
  DOCUMENT_TOO_LONG_MESSAGE,
  MAX_DOCUMENT_CHARACTERS,
  MAX_DOCUMENT_WORDS,
} from "~/schemas/ai"
import { ajv } from "~/utils/ajv"

import { cleanText, toValidAltText } from "./cleanText"

export type ProseNode = NonNullable<ProseContent>[number]
type NodeOf<T extends ProseNode["type"]> = Extract<ProseNode, { type: T }>
export type ListNode = NodeOf<"orderedList"> | NodeOf<"unorderedList">
export type ListItemNode = ListNode["content"][number]
type TableNode = NodeOf<"table">
type TableRowNode = TableNode["content"][number]
type TableCellNode = TableRowNode["content"][number]
type ParagraphNode = NodeOf<"paragraph">
type HeadingLevel = NodeOf<"heading">["attrs"]["level"]
type InlineNode = NonNullable<ParagraphNode["content"]>[number]
type Marks = NonNullable<TextProps["marks"]>

export interface TextUnit {
  id: string
  type: "text"
  node: ProseNode
  position?: string
}
export interface ImageUnit {
  id: string
  type: "image"
  imageId: string
  alt?: string
  preview?: string
}
export type SourceUnit = TextUnit | ImageUnit

const MAX_LIST_DEPTH = 8
const MAX_TABLE_CELLS = 5_000
const MAX_NODE_DEPTH = 50
const LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"])
const SIMPLE_MARKS = new Set([
  "bold",
  "italic",
  "strike",
  "subscript",
  "superscript",
  "underline",
])

const validateProse = ajv.compile<IsomerComponent>(
  getComponentSchema({ component: "prose" }),
)

const documentTooLong = () =>
  new TRPCError({ code: "BAD_REQUEST", message: DOCUMENT_TOO_LONG_MESSAGE })

interface RawNode {
  type?: unknown
  text?: unknown
  attrs?: Record<string, unknown>
  marks?: unknown
  content: RawNode[]
}

const toRawNode = (value: unknown, depth = 0): RawNode | undefined => {
  if (typeof value !== "object" || value === null || depth > MAX_NODE_DEPTH) {
    return undefined
  }
  const { type, text, attrs, marks, content } = value as Record<string, unknown>
  return {
    type,
    text,
    attrs:
      typeof attrs === "object" && attrs !== null
        ? (attrs as Record<string, unknown>)
        : undefined,
    marks,
    content: Array.isArray(content)
      ? content.flatMap((child) => toRawNode(child, depth + 1) ?? [])
      : [],
  }
}

const cleanHref = (href: unknown): string | undefined => {
  if (typeof href !== "string") return undefined
  const cleaned = cleanText(href).trim()
  try {
    return LINK_PROTOCOLS.has(new URL(cleaned).protocol) ? cleaned : undefined
  } catch {
    return undefined
  }
}

const cleanMarks = (marks: unknown): Marks => {
  if (!Array.isArray(marks)) return []
  const seen = new Set<string>()
  return (marks as unknown[]).flatMap((mark) => {
    const { type, attrs } = (mark ?? {}) as {
      type?: unknown
      attrs?: { href?: unknown }
    }
    if (typeof type !== "string" || seen.has(type)) return []
    seen.add(type)
    if (type === "link") {
      const href = cleanHref(attrs?.href)
      return href ? [{ type, attrs: { href } }] : []
    }
    return SIMPLE_MARKS.has(type) ? [{ type } as Marks[number]] : []
  })
}

const isBlank = (nodes: InlineNode[]) =>
  nodes.every((node) => node.type === "hardBreak" || !node.text.trim())

const cleanInline = (node: RawNode, removed: Set<string>): InlineNode[] => {
  if (node.type === "hardBreak") return [{ type: "hardBreak" }]
  if (typeof node.text === "string") {
    const text = cleanText(node.text, removed).replace(/\s+/g, " ")
    if (!text) return []
    const marks = cleanMarks(node.marks)
    return [{ type: "text", text, ...(marks.length > 0 && { marks }) }]
  }
  return node.content.flatMap((child) => cleanInline(child, removed))
}

const cleanParagraph = (
  node: RawNode,
  removed: Set<string>,
): ParagraphNode | undefined => {
  const content = cleanInline(node, removed)
  return isBlank(content) ? undefined : { type: "paragraph", content }
}

const toParagraphs = (node: RawNode, removed: Set<string>): ParagraphNode[] => {
  const isLeaf = node.content.every(
    ({ type }) => type === "text" || type === "hardBreak",
  )
  if (isLeaf) {
    const paragraph = cleanParagraph(node, removed)
    return paragraph ? [paragraph] : []
  }
  return node.content.flatMap((child) => toParagraphs(child, removed))
}

const isList = ({ type }: RawNode) =>
  type === "orderedList" || type === "unorderedList"

const cleanList = (
  node: RawNode,
  removed: Set<string>,
  depth = 1,
): ListNode | undefined => {
  const content = node.content.flatMap((item): ListItemNode[] => {
    const lines = item.content
      .filter((child) => !isList(child))
      .flatMap((child) => toParagraphs(child, removed))
    const nested = item.content.filter(isList)
    if (depth >= MAX_LIST_DEPTH) {
      lines.push(...nested.flatMap((list) => toParagraphs(list, removed)))
    }
    const paragraph: ParagraphNode = {
      type: "paragraph",
      content: lines.flatMap((line, index) => [
        ...(index > 0 ? [{ type: "hardBreak" as const }] : []),
        ...(line.content ?? []),
      ]),
    }
    const lists =
      depth < MAX_LIST_DEPTH
        ? nested.flatMap((list) => cleanList(list, removed, depth + 1) ?? [])
        : []
    if (lines.length === 0 && lists.length === 0) return []
    return [{ type: "listItem", content: [paragraph, ...lists] }]
  })
  if (content.length === 0) return undefined

  if (node.type === "unorderedList") return { type: "unorderedList", content }
  const start = node.attrs?.start
  return {
    type: "orderedList",
    ...(Number.isSafeInteger(start) && { attrs: { start: start as number } }),
    content,
  }
}

const cleanSpan = (span: unknown) =>
  Number.isInteger(span) && (span as number) > 1 && (span as number) <= 100
    ? (span as number)
    : undefined

const cleanTable = (
  node: RawNode,
  removed: Set<string>,
): TableNode | undefined => {
  const cellCount = node.content.reduce(
    (count, row) => count + row.content.length,
    0,
  )
  if (cellCount > MAX_TABLE_CELLS) throw documentTooLong()

  const content = node.content.flatMap((row): TableRowNode[] => {
    const cells = row.content.map((cell): TableCellNode => {
      const colspan = cleanSpan(cell.attrs?.colspan)
      const rowspan = cleanSpan(cell.attrs?.rowspan)
      const attrs = {
        ...(colspan && { colspan }),
        ...(rowspan && { rowspan }),
      }
      const empty: ParagraphNode[] = [{ type: "paragraph" }]

      if (cell.type === "tableHeader") {
        const paragraphs = toParagraphs(cell, removed)
        return {
          type: "tableHeader",
          attrs,
          content: paragraphs.length > 0 ? paragraphs : empty,
        }
      }
      const blocks = cell.content.flatMap(
        (child): (ParagraphNode | ListNode)[] => {
          if (!isList(child)) return toParagraphs(child, removed)
          const list = cleanList(child, removed)
          return list ? [list] : []
        },
      )
      return {
        type: "tableCell",
        attrs,
        content: blocks.length > 0 ? blocks : empty,
      }
    })
    return cells.length > 0
      ? [{ type: "tableRow", content: cells } as const]
      : []
  })
  const table: TableNode = { type: "table", attrs: { caption: "" }, content }
  return getNodeText(table) ? table : undefined
}

const cleanHeading = (
  node: RawNode,
  removed: Set<string>,
): ProseNode | undefined => {
  const paragraph = cleanParagraph(node, removed)
  if (!paragraph) return undefined
  if (getLinks(paragraph).length > 0) return paragraph

  const level = Number(node.attrs?.level)
  return {
    type: "heading",
    attrs: {
      level: (level >= 2 && level <= 6 ? Math.trunc(level) : 2) as HeadingLevel,
    },
    content: [{ type: "text", text: getNodeText(paragraph) }],
  }
}

const cleanNode = (raw: RawNode, removed: Set<string>): ProseNode[] => {
  const cleaned = (() => {
    switch (raw.type) {
      case "divider":
        return { type: "divider" as const }
      case "heading":
        return cleanHeading(raw, removed)
      case "orderedList":
      case "unorderedList":
        return cleanList(raw, removed)
      case "table":
        return cleanTable(raw, removed)
      default:
        return cleanParagraph(raw, removed)
    }
  })()
  if (!cleaned) return []
  if (validateProse({ type: "prose", content: [cleaned] })) return [cleaned]
  return toParagraphs(raw, new Set()).filter((paragraph) =>
    validateProse({ type: "prose", content: [paragraph] }),
  )
}

type AnyNode = ProseNode | ListItemNode | TableRowNode | TableCellNode

const isText = (node: AnyNode | InlineNode): node is TextProps =>
  node.type === "text"

const getLines = (node: AnyNode): TextProps[][] => {
  const children = ("content" in node && node.content) || []
  const lines: TextProps[][] = [[]]
  for (const child of children as (AnyNode | InlineNode)[]) {
    if (isText(child)) lines.at(-1)?.push(child)
    else if (child.type === "hardBreak") lines.push([])
    else lines.push(...getLines(child), [])
  }
  return lines.filter((line) => line.length > 0)
}

export const getNodeText = (node: AnyNode): string =>
  getLines(node)
    .map((line) => line.map(({ text }) => text).join(""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()

export interface SourceLink {
  href: string
  text: string
}

export const getLinks = (node: AnyNode): SourceLink[] =>
  getLines(node).flatMap((line) => {
    const links: SourceLink[] = []
    let previousHref: string | null | undefined
    for (const { text, marks } of line) {
      const link = marks?.find((mark) => mark.type === "link")
      const href = link?.type === "link" ? link.attrs.href : undefined
      const last = links.at(-1)
      if (href && href === previousHref && last) last.text += text
      else if (href) links.push({ href, text })
      previousHref = href
    }
    return links.map(({ href, text }) => ({ href, text: text.trim() }))
  })

export const cleanUnits = (
  units: DocumentUnit[],
): { units: SourceUnit[]; removedCharacters: Set<string> } => {
  const removedCharacters = new Set<string>()

  const cleaned = units.flatMap((unit): SourceUnit[] => {
    if (unit.type === "image") {
      return [
        {
          id: "",
          type: "image",
          imageId: unit.imageId,
          alt: toValidAltText(unit.alt, removedCharacters),
          preview: unit.preview,
        },
      ]
    }
    const raw = toRawNode(unit.node)
    if (!raw) return []
    return cleanNode(raw, removedCharacters).map((node) => ({
      id: "",
      type: "text",
      node,
      position: unit.position,
    }))
  })

  let characters = 0
  let words = 0
  for (const unit of cleaned) {
    if (unit.type !== "text") continue
    const text = getNodeText(unit.node)
    characters += text.length
    words += text.split(" ").length
  }
  if (characters > MAX_DOCUMENT_CHARACTERS || words > MAX_DOCUMENT_WORDS) {
    throw documentTooLong()
  }

  return {
    units: cleaned.map((unit, index) => ({ ...unit, id: `u${index + 1}` })),
    removedCharacters,
  }
}
