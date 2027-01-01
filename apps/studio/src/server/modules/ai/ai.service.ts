import type { UnwrapTagged } from "type-fest"
import type { z } from "zod"
import type { generatePageFromDocumentSchema } from "~/schemas/ai"
import { TRPCError } from "@trpc/server"
import { countBy } from "lodash-es"

import type { Logger } from "@isomer/logging"

import { assemblePage } from "./documentPage/assemblePage"
import { generatePlan } from "./documentPage/generatePlan"
import { ALLOWED_BLOCK_TYPES } from "./documentPage/plan"
import { cleanUnits, getNodeText } from "./documentPage/units"

type GeneratePageFromDocumentProps = Pick<
  z.infer<typeof generatePageFromDocumentSchema>,
  "fileType" | "layout" | "pageCount" | "title" | "units"
> & { logger: Logger<string>; abortSignal: AbortSignal }

export const generatePageFromDocument = async ({
  fileType,
  layout,
  pageCount,
  title,
  units: documentUnits,
  logger,
  abortSignal,
}: GeneratePageFromDocumentProps) => {
  const start = Date.now()
  const { units, removedCharacters } = cleanUnits(documentUnits)
  if (units.length === 0) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "We couldn't find anything to add to the page in this file.",
    })
  }

  const plan = await generatePlan({
    layout,
    title,
    units,
    logger,
    abortSignal,
  })
  const { page, reviewItems, failedBlockTypes, isPlainText, isPlanRejected } =
    assemblePage({ layout, units, plan })
  if (removedCharacters.size > 0) {
    reviewItems.push({
      type: "charactersRemoved",
      characters: [...removedCharacters].join(" "),
    })
  }

  logger.info(
    {
      fileType,
      layout,
      pageCount,
      wordCount: units.reduce(
        (count, unit) =>
          unit.type === "text"
            ? count + getNodeText(unit.node).split(" ").length
            : count,
        0,
      ),
      imageCount: units.filter(({ type }) => type === "image").length,
      durationMs: Date.now() - start,
      isPlainText,
      isPlanRejected,
      blockCounts: countBy(page.content, "type"),
      failedBlockCounts: countBy(failedBlockTypes),
      reviewItemCounts: countBy(reviewItems, "type"),
    },
    "Generated a page from a document",
  )

  return { content: page, reviewItems }
}

export const isContentAllowedForLayout = (
  { layout: contentLayout, content }: UnwrapTagged<PrismaJson.BlobJsonContent>,
  layout: string,
): boolean => {
  if (contentLayout !== layout) return false
  if (layout !== "content" && layout !== "article") return false
  const allowedTypes: readonly string[] = ALLOWED_BLOCK_TYPES[layout]
  return content.every(({ type }) => allowedTypes.includes(type))
}
