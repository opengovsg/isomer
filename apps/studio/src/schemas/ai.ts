import { z } from "zod"

import { createPageSchema } from "./page"

export const DOCUMENT_PAGE_LAYOUTS = ["content", "article"] as const
export type DocumentPageLayout = (typeof DOCUMENT_PAGE_LAYOUTS)[number]

export const MAX_DOCUMENT_BYTES = 20_000_000
export const MAX_DOCUMENT_PDF_PAGES = 20
export const MAX_DOCUMENT_WORDS = 10_000
export const MAX_DOCUMENT_CHARACTERS = 100_000
export const MAX_DOCUMENT_UNITS = 2_000
export const MAX_DOCUMENT_PREVIEWS = 20
// Vercel rejects request bodies over 4.5 MB
export const MAX_GENERATE_REQUEST_BYTES = 4_000_000

export const DOCUMENT_TOO_LONG_MESSAGE =
  "This document is too long. Split it into smaller documents and create a page for each."

export const IMAGE_PLACEHOLDER_PREFIX = "document-image:"

const contentUnitSchema = z.object({
  type: z.literal("content"),
  node: z.unknown(),
  position: z
    .string()
    .regex(/^p\d{1,3} x\d{1,5} y\d{1,5}$/) // e.g. "p2 x72 y540"
    .optional(),
})

const imageUnitSchema = z.object({
  type: z.literal("image"),
  imageId: z.string().regex(/^img\d{1,4}$/), // e.g. "img12"
  alt: z.string().max(5_000).optional(),
  preview: z.base64().max(1_000_000).optional(),
})

const documentUnitSchema = z.discriminatedUnion("type", [
  contentUnitSchema,
  imageUnitSchema,
])
export type DocumentUnit = z.infer<typeof documentUnitSchema>

export const generatePageFromDocumentSchema = createPageSchema
  .omit({ layout: true, content: true })
  .extend({
    layout: z.enum(DOCUMENT_PAGE_LAYOUTS),
    fileType: z.enum(["docx", "pdf"]),
    pageCount: z.number().int().positive().optional(),
    units: z
      .array(documentUnitSchema)
      .min(1)
      .max(MAX_DOCUMENT_UNITS, { error: DOCUMENT_TOO_LONG_MESSAGE }),
  })

const reviewItemSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("aiAltText"), alt: z.string() }),
  z.object({ type: z.literal("aiSummary") }),
  z.object({ type: z.literal("aiTitle"), title: z.string() }),
  z.object({ type: z.literal("missingSummary") }),
  z.object({ type: z.literal("visualsNotAdded"), count: z.number() }),
  z.object({ type: z.literal("undetectedVisuals") }),
  z.object({
    type: z.literal("scannedPages"),
    pages: z.array(z.number().int().positive()),
  }),
  z.object({ type: z.literal("blockAsText"), blockType: z.string() }),
  z.object({ type: z.literal("pageAsText") }),
  z.object({ type: z.literal("charactersRemoved"), characters: z.string() }),
  z.object({ type: z.literal("addedAsText"), text: z.string() }),
  z.object({ type: z.literal("leftOut"), text: z.string() }),
])
export type ReviewItem = z.infer<typeof reviewItemSchema>
export const reviewItemsSchema = z.array(reviewItemSchema)
