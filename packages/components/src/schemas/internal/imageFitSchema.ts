import { Type } from "@sinclair/typebox"
import { IMAGE_FIT } from "~/interfaces/constants"
import { ARRAY_RADIO_FORMAT } from "~/interfaces/format"

const generateImageFitSchema = (props: {
  title: string
  description?: string
  format?: string
  readOnly?: boolean
}) =>
  Type.Union(
    [
      Type.Literal(IMAGE_FIT.Cover, {
        title: "Default (recommended)",
      }),
      Type.Literal(IMAGE_FIT.Content, {
        title: "Resize image to fit",
      }),
    ],
    {
      default: IMAGE_FIT.Cover,
      format: ARRAY_RADIO_FORMAT,
      ...props,
    },
  )

export const ChildrenPagesImageFitSchema = generateImageFitSchema({
  title: "Thumbnail display",
})

// Hidden from the card form: the image-adjustment modal now owns this control
// (see JsonFormsImageControl's initialImageFit), writing back to the same field.
export const InfoCardsImageFitSchema = generateImageFitSchema({
  title: "Image display",
  description: `Select "Resize image to fit" only if the image has a white background.`,
  format: "hidden",
  readOnly: true,
})

// Same pattern as InfoCardsImageFitSchema, for a Timeline entry image. The
// help text names tall images because most timeline photos are landscape and
// the frame is 3:2.
export const TimelineImageFitSchema = generateImageFitSchema({
  title: "Image display",
  description: `Select "Resize image to fit" only if the image is tall or would lose something important when cropped.`,
  format: "hidden",
  readOnly: true,
})

// Same pattern as InfoCardsImageFitSchema, for the collection item thumbnail
// (page.image).
export const CollectionThumbnailImageFitSchema = generateImageFitSchema({
  title: "Image display",
  description: `Select "Resize image to fit" only if the image has a white background.`,
  format: "hidden",
  readOnly: true,
})
