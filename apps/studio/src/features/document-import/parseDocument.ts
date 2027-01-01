import {
  MAX_DOCUMENT_BYTES,
  MAX_DOCUMENT_CHARACTERS,
  MAX_DOCUMENT_UNITS,
  MAX_DOCUMENT_WORDS,
} from "~/schemas/ai"

import type { ParsedDocument } from "./types"
import { DocumentError } from "./errors"
import { prepareImages } from "./images"
import { getText } from "./types"

const getFileType = ({ name }: File) => {
  const extension = name.split(".").pop()?.toLowerCase()
  return extension === "docx" || extension === "pdf" ? extension : undefined
}

export const parseDocument = async (file: File): Promise<ParsedDocument> => {
  const fileType = getFileType(file)
  if (!fileType) throw new DocumentError("wrongType")
  if (file.size > MAX_DOCUMENT_BYTES) throw new DocumentError("tooLong")

  const result =
    fileType === "docx"
      ? await (await import("./parseDocx")).parseDocx(file)
      : await (await import("./parsePdf")).parsePdf(file)

  const text = result.units
    .flatMap((unit) => (unit.type === "content" ? getText(unit.node) : []))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
  if (!text) throw new DocumentError("noText")
  const wordCount = text.split(" ").length
  if (
    wordCount > MAX_DOCUMENT_WORDS ||
    text.length > MAX_DOCUMENT_CHARACTERS ||
    result.units.length > MAX_DOCUMENT_UNITS
  ) {
    throw new DocumentError("tooLong")
  }

  const { units, images, skippedCount } = await prepareImages(result.units)
  return {
    fileType,
    pageCount: result.pageCount,
    wordCount,
    units,
    images,
    notices: [
      ...result.notices,
      ...(skippedCount > 0
        ? [{ type: "visualsNotAdded" as const, count: skippedCount }]
        : []),
    ],
  }
}
