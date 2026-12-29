import type { Static } from "@sinclair/typebox"
import type { IsomerPageLayoutType, IsomerSiteProps } from "~/types"
import { Type } from "@sinclair/typebox"
import { TimelineImageFitSchema } from "~/schemas/internal"
import {
  NON_EMPTY_STRING_ERROR_MESSAGE,
  NON_EMPTY_STRING_REGEX,
} from "~/utils/validation"

import { TIMELINE_ENTRY_LAYOUT_FORMAT } from "../format"
import { IsomerString } from "../primitives/IsomerString"
import { AltTextSchema, generateAdjustableImageFields } from "./Image"

export const TIMELINE_MAX_ENTRIES = 30

const TimelineEntrySchema = Type.Object(
  {
    date: IsomerString({
      title: "Date",
      description:
        "Write it the way readers should see it, e.g., 1984, March 2027, 1 to 15 June 2027. If the date is the same as the entry above, it's shown once.",
      pattern: NON_EMPTY_STRING_REGEX,
      errorMessage: NON_EMPTY_STRING_ERROR_MESSAGE,
    }),
    title: IsomerString({
      title: "Title",
      description: "A short name for what happened.",
      pattern: NON_EMPTY_STRING_REGEX,
      errorMessage: NON_EMPTY_STRING_ERROR_MESSAGE,
    }),
    description: Type.Optional(
      IsomerString({
        title: "Description",
        description:
          "Keep to 1–2 short paragraphs so the timeline stays easy to scan.",
        format: "textarea",
      }),
    ),
    ...generateAdjustableImageFields("imageSrc", { optional: true }),
    imageAlt: Type.Optional(
      IsomerString({
        title: AltTextSchema.title,
        description:
          "Add a descriptive text so that visually impaired users can understand your image",
        pattern: AltTextSchema.pattern,
        errorMessage: AltTextSchema.errorMessage,
      }),
    ),
    imageFit: Type.Optional(TimelineImageFitSchema),
    imageCaption: Type.Optional(
      IsomerString({
        title: "Caption",
        description:
          "Describe the image or add attributions. To make sure your caption is readable, keep it under 250 characters.",
        format: "textarea",
      }),
    ),
  },
  {
    format: TIMELINE_ENTRY_LAYOUT_FORMAT,
    if: {
      properties: { imageSrc: { type: "string", minLength: 1 } },
      required: ["imageSrc"],
    },
    then: { required: ["imageAlt"] },
  },
)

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
    title: Type.Optional(
      IsomerString({
        title: "Title",
        description:
          "Shows as a heading and in table of contents. Add one if the page has more than one timeline.",
        pattern: NON_EMPTY_STRING_REGEX,
        errorMessage: NON_EMPTY_STRING_ERROR_MESSAGE,
      }),
    ),
    subtitle: Type.Optional(
      IsomerString({
        title: "Description",
        pattern: NON_EMPTY_STRING_REGEX,
        errorMessage: NON_EMPTY_STRING_ERROR_MESSAGE,
      }),
    ),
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
