import type { Static } from "@sinclair/typebox"
import type { IsomerPageLayoutType, IsomerSiteProps } from "~/types"
import { Type } from "@sinclair/typebox"
import { TimelineImageFitSchema } from "~/schemas/internal"
import { NON_EMPTY_STRING_REGEX } from "~/utils/validation"

import { IsomerString } from "../primitives/IsomerString"
import { AltTextSchema, generateAdjustableImageFields } from "./Image"

const nonEmptyStringErrorMessage = {
  pattern: "cannot be empty or contain only spaces",
}

export const TIMELINE_MAX_ENTRIES = 30
export const TIMELINE_DESCRIPTION_MAX_LENGTH = 500

// Fields are in the order the content shows on the page: date, image, caption,
// title, description.
const TimelineEntrySchema = Type.Object({
  // Free text, not a date. Agencies write years, months, ranges and phrases
  // like "End August 2027".
  date: IsomerString({
    title: "Date",
    description:
      "Write it the way readers should see it, e.g., 1984, March 2027, 1 to 15 June 2027",
    pattern: NON_EMPTY_STRING_REGEX,
    errorMessage: nonEmptyStringErrorMessage,
  }),
  // The image is optional, so the alt text is too. The schema can't make one
  // field depend on another, so an image with no alt text is not rendered.
  // Blockquote does the same.
  ...generateAdjustableImageFields("imageSrc", { optional: true }),
  imageAlt: Type.Optional(AltTextSchema),
  // Set from the image adjustment modal, like InfoCards. focal applies only
  // under "cover".
  imageFit: Type.Optional(TimelineImageFitSchema),
  imageCaption: Type.Optional(
    IsomerString({
      title: "Caption",
      description:
        "Describe the image or add attributions. To make sure your caption is readable, keep it under 250 characters.",
      format: "textarea",
    }),
  ),
  title: Type.Optional(
    IsomerString({
      title: "Title",
    }),
  ),
  description: IsomerString({
    title: "Description",
    format: "textarea",
    maxLength: TIMELINE_DESCRIPTION_MAX_LENGTH,
    pattern: NON_EMPTY_STRING_REGEX,
    errorMessage: nonEmptyStringErrorMessage,
  }),
})

export const TimelineSchema = Type.Object(
  {
    type: Type.Literal("timeline", { default: "timeline" }),
    id: Type.Optional(
      Type.String({
        title: "Anchor ID",
        description: "The ID to use for anchor links",
        format: "hidden",
      }),
    ),
    title: IsomerString({
      title: "Title",
      pattern: NON_EMPTY_STRING_REGEX,
      errorMessage: nonEmptyStringErrorMessage,
    }),
    subtitle: Type.Optional(
      IsomerString({
        title: "Description",
        pattern: NON_EMPTY_STRING_REGEX,
        errorMessage: nonEmptyStringErrorMessage,
      }),
    ),
    // Shown in this order. Nothing sorts them.
    entries: Type.Array(TimelineEntrySchema, {
      title: "Entries",
      description: `You can add up to ${TIMELINE_MAX_ENTRIES} entries.`,
      minItems: 1,
      maxItems: TIMELINE_MAX_ENTRIES,
    }),
  },
  {
    title: "Timeline",
    description: "A component that displays dated entries in order",
  },
)

export type TimelineEntryProps = Static<typeof TimelineEntrySchema>

export type TimelineProps = Static<typeof TimelineSchema> & {
  layout: IsomerPageLayoutType
  site: IsomerSiteProps
  headingLevel: number
  shouldLazyLoad?: boolean
}
