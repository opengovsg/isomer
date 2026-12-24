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

// Text fields come first and the image fields last, like Cards. The two
// required fields (date, title) stay at the top, and showing or hiding alt text
// and caption moves nothing else.
const TimelineEntrySchema = Type.Object(
  {
    // Free text, not a date. Agencies write years, months, ranges and phrases
    // like "End August 2027".
    date: IsomerString({
      title: "Date",
      description:
        "Write it the way readers should see it, e.g., 1984, March 2027, 1 to 15 June 2027. If the date is the same as the entry above, it's shown once.",
      pattern: NON_EMPTY_STRING_REGEX,
      errorMessage: nonEmptyStringErrorMessage,
    }),
    // Required: a date and what happened is the smallest useful entry. It
    // shows as a heading, so the help text asks for a short one.
    title: IsomerString({
      title: "Title",
      description: "A short name for what happened.",
      pattern: NON_EMPTY_STRING_REGEX,
      errorMessage: nonEmptyStringErrorMessage,
    }),
    // Optional, for entries that need more than the title. No length limit.
    // Real history entries run from one sentence to a few paragraphs, so the
    // help text advises and nothing blocks. No pattern either: a description
    // that was typed and then cleared must not block saving.
    description: Type.Optional(
      IsomerString({
        title: "Description",
        description:
          "Keep to 1–2 short paragraphs so the timeline stays easy to scan.",
        format: "textarea",
      }),
    ),
    ...generateAdjustableImageFields("imageSrc", { optional: true }),
    // Optional on its own, required once the entry has an image. See the
    // if/then rule under these fields.
    // Same title, pattern and error as the shared alt text field. Only the
    // help text differs.
    imageAlt: Type.Optional(
      IsomerString({
        title: AltTextSchema.title,
        description:
          "Add a descriptive text so that visually impaired users can understand your image",
        pattern: AltTextSchema.pattern,
        errorMessage: AltTextSchema.errorMessage,
        // Studio shows this field only while the entry has an image.
        showWhenSet: "imageSrc",
      }),
    ),
    // Set from the image adjustment modal, like InfoCards. focal applies only
    // under "cover".
    imageFit: Type.Optional(TimelineImageFitSchema),
    imageCaption: Type.Optional(
      IsomerString({
        title: "Caption",
        description:
          "Describe the image or add attributions. To make sure your caption is readable, keep it under 250 characters.",
        format: "textarea",
        showWhenSet: "imageSrc",
      }),
    ),
  },
  {
    // An entry with an image must have alt text. Same if/then approach as
    // the carousel limit in InfoCards.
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
    // Optional: a timeline often sits under a page title that already says
    // what it is.
    title: Type.Optional(
      IsomerString({
        title: "Title",
        description:
          "Shows as a heading and in table of contents. Add one if the page has more than one timeline.",
        pattern: NON_EMPTY_STRING_REGEX,
        errorMessage: nonEmptyStringErrorMessage,
      }),
    ),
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
