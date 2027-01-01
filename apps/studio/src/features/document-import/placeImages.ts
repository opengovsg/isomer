import type { IsomerSchema } from "@opengovsg/isomer-components"
import type { ReviewItem } from "~/schemas/ai"
import { ImageGallerySchema } from "@opengovsg/isomer-components"
import { omitBy } from "lodash-es"
import { IMAGE_PLACEHOLDER_PREFIX } from "~/schemas/ai"

type PageContent = Pick<IsomerSchema, "content">
type Block = IsomerSchema["content"][number]

const MIN_GALLERY_IMAGES = ImageGallerySchema.properties.images.minItems ?? 1

const getImageId = (value: unknown) =>
  typeof value === "string" && value.startsWith(IMAGE_PLACEHOLDER_PREFIX)
    ? value.slice(IMAGE_PLACEHOLDER_PREFIX.length)
    : undefined

const isImageField = (cardField: string) => cardField.startsWith("image")

export const getUsedImageIds = (value: unknown): string[] => {
  const imageId = getImageId(value)
  if (imageId) return [imageId]
  return value !== null && typeof value === "object"
    ? [...new Set(Object.values(value).flatMap(getUsedImageIds))]
    : []
}

export const placeImages = <T extends PageContent>(
  page: T,
  paths: ReadonlyMap<string, string>,
): { page: T; reviewItems: ReviewItem[] } => {
  const reviewItems: ReviewItem[] = []
  const missingIds = getUsedImageIds(page.content).filter(
    (id) => !paths.has(id),
  )
  const isMissing = (src: unknown) => {
    const imageId = getImageId(src)
    return imageId !== undefined && !paths.has(imageId)
  }

  const withoutMissingImages = (block: Block): Block[] => {
    if (!getUsedImageIds(block).some((id) => !paths.has(id))) return [block]
    switch (block.type) {
      case "image":
        return []
      case "contentpic":
        return [block.content]
      case "infocards":
        return [
          {
            ...block,
            variant: "cardsWithoutImages",
            cards: block.cards.map((card) =>
              omitBy(card, (_, key) => isImageField(key)),
            ),
          } as Block,
        ]
      case "imagegallery": {
        const images = block.images.filter(({ src }) => !isMissing(src))
        for (const { src, caption } of block.images) {
          if (isMissing(src) && caption) {
            reviewItems.push({ type: "leftOut", text: caption })
          }
        }
        return images.length >= MIN_GALLERY_IMAGES
          ? [{ ...block, images }]
          : images.map((image) => ({
              type: "image",
              size: "default",
              ...image,
            }))
      }
      default:
        throw new Error(`Can't remove an image from ${block.type}`)
    }
  }

  const replace = <V>(value: V): V => {
    const path = paths.get(getImageId(value) ?? "")
    if (path) return path as V
    if (Array.isArray(value)) return value.map(replace) as V
    return value !== null && typeof value === "object"
      ? (Object.fromEntries(
          Object.entries(value).map(([key, child]) => [key, replace(child)]),
        ) as V)
      : value
  }

  const content = replace(page.content.flatMap(withoutMissingImages))
  if (missingIds.length > 0) {
    reviewItems.push({ type: "visualsNotAdded", count: missingIds.length })
  }
  return { page: { ...page, content }, reviewItems }
}
