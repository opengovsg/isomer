import type { DocumentUnit, ReviewItem } from "~/schemas/ai"

export interface ProseNode {
  type: string
  text?: string
  attrs?: Record<string, unknown>
  marks?: { type: string; attrs?: Record<string, unknown> }[]
  content?: ProseNode[]
}

export type ParsedUnit =
  | { type: "content"; node: ProseNode; position?: string }
  | { type: "image"; image: ImageBitmap | Blob; alt?: string }

export interface ParserResult {
  units: ParsedUnit[]
  pageCount?: number
  notices: ReviewItem[]
}

export interface ParsedDocument {
  fileType: "docx" | "pdf"
  pageCount?: number
  wordCount: number
  units: DocumentUnit[]
  images: Map<string, File>
  notices: ReviewItem[]
}

export const getText = (node: ProseNode): string =>
  node.text ??
  (node.content ?? [])
    .map(getText)
    .join(node.type === "paragraph" || node.type === "heading" ? "" : " ")
