import type { Static, TSchema } from "@sinclair/typebox"
import type { IsomerSiteProps } from "~/types"
import { Type } from "@sinclair/typebox"

import { DividerSchema } from "./Divider"
import { HeadingSchema } from "./Heading"
import { OrderedListSchema } from "./OrderedList"
import { ParagraphSchema } from "./Paragraph"
import { TableSchema } from "./Table"
import { UnorderedListSchema } from "./UnorderedList"

// The notification banner's editor (useSimpleProseEditor) has paragraphs
// only.
const PROSE_CONTENT_VALUE_SCHEMA = Type.Array(ParagraphSchema)

const getProseContentSchema = <T extends TSchema[]>(nodes: [...T]) =>
  Type.Array(Type.Union(nodes), {
    title: "Content",
    minItems: 1,
  })

const divider = Type.Ref(DividerSchema)
const heading = Type.Ref(HeadingSchema)
const orderedList = Type.Ref(OrderedListSchema)
const paragraph = Type.Ref(ParagraphSchema)
const table = Type.Ref(TableSchema)
const unorderedList = Type.Ref(UnorderedListSchema)

// The nodes each of Studio's rich text editors offers.
const PROSE_CONTENT_SCHEMA = getProseContentSchema([
  divider,
  heading,
  orderedList,
  paragraph,
  table,
  unorderedList,
])
const NO_HEADING_CONTENT_SCHEMA = getProseContentSchema([
  divider,
  orderedList,
  paragraph,
  table,
  unorderedList,
])
const NO_HEADING_OR_TABLE_CONTENT_SCHEMA = getProseContentSchema([
  divider,
  orderedList,
  paragraph,
  unorderedList,
])
const NO_TABLE_CONTENT_SCHEMA = getProseContentSchema([
  divider,
  heading,
  orderedList,
  paragraph,
  unorderedList,
])

const BASE_PROSE_META = {
  title: "Content",
}

export type ComponentsWithProse =
  | "prose"
  | "accordion"
  | "callout"
  | "contentpic"
  | "simple-prose"

const generateProseSchema = ({
  id,
  format = "prose",
  isRequired = false,
  content = PROSE_CONTENT_SCHEMA,
}: {
  id?: string
  format?: ComponentsWithProse
  isRequired?: boolean
  content?: TSchema
}) => {
  // Typed as every node, so renderers see one content type.
  const contentSchema = content as typeof PROSE_CONTENT_SCHEMA
  return Type.Object(
    {
      type: Type.Literal("prose"),
      content: isRequired ? contentSchema : Type.Optional(contentSchema),
    },
    {
      ...(id && { $id: id }),
      ...BASE_PROSE_META,
      format,
    },
  )
}

// NOTE: We need this for other parts of our codebase
// that relies on json forms but is not part of components.
// because our original prose schema uses `Type.Ref`,
// these sections of our codebase are unable to extract the reference
// leading to errors
export const SimpleProseSchema = Type.Object(
  {
    type: Type.Literal("prose"),
    content: PROSE_CONTENT_VALUE_SCHEMA,
  },
  { format: "simple-prose" },
)

export const ProseSchema = generateProseSchema({
  id: "components-native-prose",
})
export const AccordionProseSchema = generateProseSchema({
  format: "accordion",
  isRequired: true,
  content: NO_HEADING_CONTENT_SCHEMA,
})
export const CalloutProseSchema = generateProseSchema({
  format: "callout",
  isRequired: true,
  content: NO_HEADING_OR_TABLE_CONTENT_SCHEMA,
})
export const ContentpicProseSchema = generateProseSchema({
  format: "contentpic",
  isRequired: true,
  content: NO_TABLE_CONTENT_SCHEMA,
})

export type ProseProps = Static<typeof ProseSchema> & {
  site: IsomerSiteProps
  // Applied to every heading rendered within this Prose block — see
  // HeadingProps.headingLevel.
  headingLevel: number
}
export type ProseContent = ProseProps["content"]
