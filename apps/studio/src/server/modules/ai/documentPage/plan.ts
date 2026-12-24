import type { DocumentPageLayout } from "~/schemas/ai"
import { z } from "zod"
import {
  ARTICLE_ALLOWED_BLOCKS,
  CONTENT_ALLOWED_BLOCKS,
} from "~/components/PageEditor/constants"

export type AllowedBlockType = (
  | typeof ARTICLE_ALLOWED_BLOCKS
  | typeof CONTENT_ALLOWED_BLOCKS
)[number]["types"][number]

export const ALLOWED_BLOCK_TYPES: Record<
  DocumentPageLayout,
  readonly AllowedBlockType[]
> = {
  article: ARTICLE_ALLOWED_BLOCKS.flatMap(({ types }) => types),
  content: CONTENT_ALLOWED_BLOCKS.flatMap(({ types }) => types),
}

// Claude compiles this into a grammar, so it stays small and flat: no unions, no
// recursion and no length or count limits. The assembler checks what's missing
// here. Built once per layout because each new schema is compiled again.
const createPlanSchema = (layout: DocumentPageLayout) =>
  z.object({
    summary: z.object({
      sourceId: z.string().optional(),
      generated: z.string().optional(),
    }),
    documentDate: z.object({ unitId: z.string(), date: z.string() }).optional(),
    blocks: z.array(
      z.object({
        type: z.enum([...ALLOWED_BLOCK_TYPES[layout], "table"]),
        titleId: z.string().optional(),
        generatedTitle: z.string().optional(),
        descriptionId: z.string().optional(),
        unitIds: z.array(z.string()).optional(),
        imageId: z.string().optional(),
        linkId: z.string().optional(),
        items: z
          .array(
            z.object({
              titleId: z.string().optional(),
              descriptionId: z.string().optional(),
              imageId: z.string().optional(),
              linkId: z.string().optional(),
            }),
          )
          .optional(),
        rows: z.array(z.array(z.string())).optional(),
      }),
    ),
    altTexts: z.array(z.object({ imageId: z.string(), alt: z.string() })),
    omitted: z.array(
      z.object({
        unitId: z.string(),
        reason: z.enum([
          "repeats_page_title",
          "table_of_contents",
          "header_or_footer",
          "decorative_image",
        ]),
      }),
    ),
  })

export const PLAN_SCHEMAS = {
  article: createPlanSchema("article"),
  content: createPlanSchema("content"),
} as const satisfies Record<DocumentPageLayout, z.ZodType>

export type Plan = z.infer<ReturnType<typeof createPlanSchema>>
export type PlanBlock = Plan["blocks"][number]
