import type { Static } from "@sinclair/typebox"
import type { IsomerSiteProps } from "~/types"
import { Type } from "@sinclair/typebox"

import { AttrsDirSchema } from "../internal/AttrsDir"
import { PlainTextSchema } from "./Text"

// excludes 1 as it should only be used for the page title i.e ContentPageHeader
export const HeadingLevels = [2, 3, 4, 5] as const

export const HeadingSchema = Type.Object(
  {
    type: Type.Literal("heading", { default: "heading" }),
    attrs: Type.Object({
      // Used for anchor links
      id: Type.Optional(
        Type.String({
          title: "Heading anchor ID",
          description: "The ID to use for this heading in anchor links",
        }),
      ),
      level: Type.Union(
        HeadingLevels.map((level) => Type.Literal(level)),
        {
          title: "Heading level",
          description: "The level of the heading to use",
          type: "integer",
        },
      ),
      dir: AttrsDirSchema,
    }),
    content: Type.Optional(Type.Array(PlainTextSchema)),
  },
  {
    $id: "components-native-heading",
    title: "Heading component",
    description: "A heading element that defines a title for a section",
  },
)

export type HeadingProps = Static<typeof HeadingSchema> & {
  site: IsomerSiteProps
  // The actual <h#> tag to render, computed from this heading's position in
  // the page (see renderPageContent/renderComponent). `attrs.level` no longer
  // determines the tag — it only selects the visual style/font size.
  headingLevel: number
}
