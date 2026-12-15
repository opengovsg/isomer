import type { Static } from "@sinclair/typebox"
import type { IsomerSiteProps } from "~/types"
import { Type } from "@sinclair/typebox"

import { AttrsDirSchema } from "../internal/AttrsDir"
import { HardBreakSchema } from "../internal/HardBreak"
import { TextSchema } from "./Text"

export const ParagraphSchema = Type.Object(
  {
    type: Type.Literal("paragraph", { default: "paragraph" }),
    attrs: Type.Optional(
      Type.Object({
        dir: AttrsDirSchema,
        // One step of indentation for a plain paragraph; TipTap saves unset as null.
        indent: Type.Optional(Type.Union([Type.Literal(1), Type.Null()])),
      }),
    ),
    content: Type.Optional(
      Type.Array(Type.Union([HardBreakSchema, TextSchema]), {
        title: "Paragraph content",
        description: "The content of the paragraph",
      }),
    ),
  },
  {
    $id: "components-native-paragraph",
    title: "Paragraph component",
    description: "A paragraph of text",
  },
)

export type ParagraphProps = Static<typeof ParagraphSchema> & {
  site: IsomerSiteProps
}
