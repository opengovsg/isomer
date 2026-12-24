import type { DocumentUnit } from "~/schemas/ai"
import { MAX_IMG_FILE_SIZE_BYTES } from "~/lib/fileUpload"
import { MAX_DOCUMENT_PREVIEWS, MAX_GENERATE_REQUEST_BYTES } from "~/schemas/ai"

import type { ParsedUnit } from "./types"

const PREVIEW_LONG_EDGE = 768
const FULL_LONG_EDGE = 2400
const MIN_PICTURE_EDGE = 64
const REQUEST_OVERHEAD_BYTES = 10_000
const UPLOADABLE_TYPES: Record<string, string> = {
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
}

const drawToJpeg = async (
  bitmap: ImageBitmap,
  longEdge: number,
  quality: number,
): Promise<Blob> => {
  const scale = Math.min(1, longEdge / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Canvas isn't available")
  // JPEG has no transparency, and would turn it black
  context.fillStyle = "#fff"
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Can't encode"))),
      "image/jpeg",
      quality,
    ),
  )
}

const toBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve((reader.result as string).split(",")[1] ?? "")
    reader.onerror = () => reject(new Error("Can't read image"))
    reader.readAsDataURL(blob)
  })

export const getByteLength = (value: unknown) =>
  new Blob([JSON.stringify(value)]).size

export const prepareImages = async (
  parsedUnits: ParsedUnit[],
): Promise<{
  units: DocumentUnit[]
  images: Map<string, File>
  skippedCount: number
}> => {
  const units: DocumentUnit[] = []
  const images = new Map<string, File>()
  let skippedCount = 0

  for (const unit of parsedUnits) {
    if (unit.type === "content") {
      units.push(unit)
      continue
    }
    try {
      const original = unit.image instanceof Blob ? unit.image : undefined
      const bitmap =
        unit.image instanceof Blob
          ? await createImageBitmap(unit.image)
          : unit.image
      if (Math.min(bitmap.width, bitmap.height) < MIN_PICTURE_EDGE) {
        bitmap.close()
        skippedCount += 1
        continue
      }
      const imageId = `img${images.size + 1}`
      const extension = original && UPLOADABLE_TYPES[original.type]
      const upload =
        extension && original.size <= MAX_IMG_FILE_SIZE_BYTES
          ? new File([original], `${imageId}.${extension}`, {
              type: original.type,
            })
          : new File(
              [await drawToJpeg(bitmap, FULL_LONG_EDGE, 0.88)],
              `${imageId}.jpg`,
              { type: "image/jpeg" },
            )
      const preview =
        images.size < MAX_DOCUMENT_PREVIEWS
          ? await toBase64(await drawToJpeg(bitmap, PREVIEW_LONG_EDGE, 0.7))
          : undefined
      bitmap.close()
      images.set(imageId, upload)
      units.push({ type: "image", imageId, alt: unit.alt, preview })
    } catch {
      skippedCount += 1
    }
  }

  dropPreviewsOverBudget(units)
  return { units, images, skippedCount }
}

export const dropPreviewsOverBudget = (units: DocumentUnit[]) => {
  let size = getByteLength(units) + REQUEST_OVERHEAD_BYTES
  for (const unit of units.toReversed()) {
    if (size <= MAX_GENERATE_REQUEST_BYTES) return
    if (unit.type !== "image" || !unit.preview) continue
    size -= unit.preview.length
    unit.preview = undefined
  }
}
