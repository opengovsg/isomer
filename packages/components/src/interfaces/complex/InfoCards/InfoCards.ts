import type { Static } from "@sinclair/typebox"
import type { IsomerPageLayoutType, IsomerSiteProps } from "~/types"
import { Type } from "@sinclair/typebox"
import { InfoCardsImageFitSchema } from "~/schemas/internal"
import { LINK_HREF_PATTERN, NON_EMPTY_STRING_REGEX } from "~/utils/validation"

import { ARRAY_RADIO_FORMAT, INFOCARDS_LAYOUT_FORMAT } from "../../format"
import { IsomerString } from "../../primitives/IsomerString"
import { AltTextSchema, generateAdjustableImageFields } from "../Image"
import {
  CARDS_WITH_FULL_IMAGES,
  CARDS_WITH_IMAGES,
  CARDS_WITHOUT_IMAGES,
  INFOCARDS_DISPLAY,
  type INFOCARD_VARIANT,
} from "./constants"

type InfoCardVariants = keyof typeof INFOCARD_VARIANT

const SingleCardNoImageSchema = Type.Object({
  title: IsomerString({
    title: "Title",
  }),
  description: Type.Optional(
    IsomerString({
      title: "Description",
      description:
        "To make sure your description is readable, keep it under 150 characters.",
    }),
  ),
  url: Type.Optional(
    Type.String({
      title: "Link destination",
      description: "When this is clicked, open:",
      format: "prefill-link",
      pattern: LINK_HREF_PATTERN,
    }),
  ),
})

const SingleCardWithImageSchema = Type.Composite([
  SingleCardNoImageSchema,
  Type.Object({
    // imageUrlImageAdjustment, from the spread. The crop is baked into imageUrl
    // under both fits. focal renders as object-position only under imageFit
    // "cover"; the editor hides the focal control for "contain", and
    // InfoCardImage ignores any stale focal there, so a letterboxed image stays
    // object-center. See the InfoCards AdjustmentConfig entries in Studio's
    // adjustmentConfigRegistry.
    ...generateAdjustableImageFields("imageUrl"),
    imageFit: Type.Optional(InfoCardsImageFitSchema),
    imageAlt: AltTextSchema,
  }),
])

const InfoCardsBaseSchema = Type.Object({
  type: Type.Literal("infocards", { default: "infocards" }),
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
    errorMessage: {
      pattern: "cannot be empty or contain only spaces",
    },
  }),
  subtitle: Type.Optional(
    IsomerString({
      title: "Description",
    }),
  ),
  // TODO: Remove "label" and "url"
  // Context: This one is a stopgap measure in lieu of linking collections to the homepage
  // Will be hidden in Studio for now
  label: Type.Optional(
    IsomerString({
      title: "Link text",
      maxLength: 50,
      description:
        "Add a link under your block. Avoid generic text such as “Click here” or “Learn more”",
      format: "hidden",
    }),
  ),
  url: Type.Optional(
    Type.String({
      title: "Link destination",
      description: "When this is clicked, open:",
      // should be link but needs to be hidden for now
      // shall not overcomlicate the schema for now since it's unavailable in Studio
      format: "hidden",
    }),
  ),
})

// Type.Intersect keeps display and maxColumns on the component object.
// The Studio renderer matches format infocards-layout and hides maxColumns
// when display is carousel.
const InfoCardsLayoutSchema = Type.Object(
  {
    display: Type.Optional(
      Type.Union(
        [
          Type.Literal(INFOCARDS_DISPLAY.wrap, {
            title: "Wrap to the next line",
          }),
          Type.Literal(INFOCARDS_DISPLAY.carousel, {
            title: "Show as a carousel",
          }),
        ],
        {
          title: "Cards layout",
          description:
            "Applies when there are more cards than fit on one line.",
          default: INFOCARDS_DISPLAY.wrap,
          format: ARRAY_RADIO_FORMAT,
        },
      ),
    ),
    maxColumns: Type.Optional(
      Type.Union(
        [
          Type.Literal("1", { title: "1 column" }),
          Type.Literal("2", { title: "2 columns" }),
          Type.Literal("3", { title: "3 columns" }),
        ],
        {
          title: "Number of columns",
          description:
            "This only affects how the block appears on large screens",
          default: "3",
        },
      ),
    ),
  },
  { format: INFOCARDS_LAYOUT_FORMAT },
)

const InfoCardsWithImageSchema = Type.Object(
  {
    variant: Type.Literal(CARDS_WITH_IMAGES, { default: CARDS_WITH_IMAGES }),
    cards: Type.Array(SingleCardWithImageSchema, {
      title: "Cards",
      minItems: 1,
      maxItems: 30,
      default: [],
    }),
  },
  {
    title: "Cards with images",
  },
)

const InfoCardsWithFullImageSchema = Type.Object(
  {
    variant: Type.Literal(CARDS_WITH_FULL_IMAGES, {
      default: CARDS_WITH_FULL_IMAGES,
    }),
    cards: Type.Array(Type.Omit(SingleCardWithImageSchema, ["description"]), {
      title: "Cards",
      minItems: 1,
      maxItems: 30,
      default: [],
    }),
  },
  {
    title: "Cards with full images",
  },
)

const InfoCardsNoImageSchema = Type.Object(
  {
    variant: Type.Literal(CARDS_WITHOUT_IMAGES, {
      default: CARDS_WITHOUT_IMAGES,
    }),
    cards: Type.Array(SingleCardNoImageSchema, {
      title: "Cards",
      minItems: 1,
      maxItems: 30,
      default: [],
    }),
  },
  {
    title: "Cards without images",
  },
)

// Use Type.Unsafe to generate oneOf (not anyOf) for AJV discriminator support.
// Type.Union generates anyOf which doesn't work with discriminator.
const InfoCardsVariantSchema = Type.Unsafe<
  | Static<typeof InfoCardsWithImageSchema>
  | Static<typeof InfoCardsNoImageSchema>
  | Static<typeof InfoCardsWithFullImageSchema>
>({
  oneOf: [
    InfoCardsWithImageSchema,
    InfoCardsNoImageSchema,
    InfoCardsWithFullImageSchema,
  ],
  discriminator: { propertyName: "variant" },
  format: ARRAY_RADIO_FORMAT,
  title: "Style",
})

export const INFOCARDS_CAROUSEL_MAX_CARDS = 6

export const InfoCardsHomepageSchema = Type.Intersect(
  [InfoCardsBaseSchema, InfoCardsLayoutSchema, InfoCardsVariantSchema],
  {
    title: "Cards",
    // Carousel caps cards. Set on the intersect so it sees both display and cards.
    if: {
      properties: { display: { const: INFOCARDS_DISPLAY.carousel } },
      required: ["display"],
    },
    then: {
      properties: { cards: { maxItems: INFOCARDS_CAROUSEL_MAX_CARDS } },
    },
  },
)

// Omits display. Carousel is homepage-only until it ships on other pages.
// TODO: Collapse InfoCardsHomepageSchema and InfoCardsDefaultSchema into one schema.
export const InfoCardsDefaultSchema = Type.Intersect(
  [
    InfoCardsBaseSchema,
    Type.Omit(InfoCardsLayoutSchema, ["display"], {
      format: INFOCARDS_LAYOUT_FORMAT,
    }),
    InfoCardsVariantSchema,
  ],
  { title: "Cards" },
)

export type SingleCardNoImageProps = Static<typeof SingleCardNoImageSchema> & {
  site: IsomerSiteProps
  isExternalLink?: boolean
  headingLevel: number
  variant?: InfoCardVariants
}
export type SingleCardWithImageProps = Static<
  typeof SingleCardWithImageSchema
> &
  Pick<Static<typeof InfoCardsLayoutSchema>, "maxColumns"> & {
    site: IsomerSiteProps
    layout: IsomerPageLayoutType
    isExternalLink?: boolean
    shouldLazyLoad?: boolean
    variant?: InfoCardVariants
    isFallback?: boolean
    headingLevel: number
  }
export type InfoCardsProps = Static<typeof InfoCardsHomepageSchema> & {
  layout: IsomerPageLayoutType
  site: IsomerSiteProps
  sectionIdx?: number // TODO: Remove this property, only used in classic theme
  shouldLazyLoad?: boolean
  headingLevel: number
}
