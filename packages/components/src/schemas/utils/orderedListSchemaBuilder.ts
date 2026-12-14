import type { TSchema } from "@sinclair/typebox"
import { Type } from "@sinclair/typebox"

export const orderedListSchemaBuilder = <T extends TSchema>(
  listItemSchema: T,
) =>
  Type.Object(
    {
      type: Type.Literal("orderedList", { default: "orderedList" }),
      attrs: Type.Optional(
        Type.Object({
          start: Type.Optional(
            Type.Number({
              title: "Starting number",
              description: "The number to start the ordered list at",
            }),
          ),
          // Studio keeps `start` in sync while this is on; TipTap saves unset as null.
          continuePrevious: Type.Optional(
            Type.Union([Type.Boolean(), Type.Null()]),
          ),
        }),
      ),
      content: Type.Array(listItemSchema, {
        title: "List items",
        minItems: 1,
      }),
    },
    {
      $id: "components-native-orderedList",
      title: "Ordered list component",
      description: "A list of items that have numbers as bullets",
    },
  )
