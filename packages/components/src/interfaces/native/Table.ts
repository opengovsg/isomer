import type { Static } from "@sinclair/typebox"
import type { IsomerSiteProps } from "~/types"
import { Type } from "@sinclair/typebox"
import { TABLE_CELL_BACKGROUND_COLOR_TOKENS } from "~/constants/tableCellBackgroundColor"
import {
  TABLE_COLUMN_MAX_WIDTH_PX,
  TABLE_COLUMN_MIN_WIDTH_PX,
} from "~/constants/tableColumnWidth"

import type { DividerProps } from "./Divider"
import type { OrderedListProps } from "./OrderedList"
import type { ParagraphProps } from "./Paragraph"
import type { UnorderedListProps } from "./UnorderedList"
import { IsomerString } from "../primitives/IsomerString"
import { OrderedListSchema } from "./OrderedList"
import { ParagraphSchema } from "./Paragraph"
import { UnorderedListSchema } from "./UnorderedList"

export const TableBaseCellSchema = Type.Object({
  colspan: Type.Optional(
    Type.Integer({
      title: "Table cell column span",
      description: "The number of columns the cell spans",
      minimum: 1,
    }),
  ),
  rowspan: Type.Optional(
    Type.Integer({
      title: "Table cell row span",
      description: "The number of rows the cell spans",
      minimum: 1,
    }),
  ),
  backgroundColor: Type.Optional(
    Type.Union(
      [
        ...TABLE_CELL_BACKGROUND_COLOR_TOKENS.map((token) =>
          Type.Literal(token),
        ),
        // TipTap persists the unset default as null on every cell in getJSON()
        Type.Null(),
      ],
      {
        title: "Table cell background colour",
        description:
          "Palette background colour token. Cleared when a cell changes between header and body.",
      },
    ),
  ),
})

// Disable rule so typescript inference can work properly
// oxlint-disable-next-line @typescript-eslint/consistent-type-definitions
type TableCellProps = {
  type: "tableCell"
  attrs?: Static<typeof TableBaseCellSchema>
  content: (
    | DividerProps
    | Omit<ParagraphProps, "site">
    | Omit<OrderedListProps, "site">
    | Omit<UnorderedListProps, "site">
  )[]
}

// NOTE: The TableCellProps interface and the underlying TableCellSchema needs
// to be in sync with each other. Unsafe is used here to bypass errors in
// TypeScript where the type instantiation is too deep.
const TableCellSchema = Type.Unsafe<TableCellProps>(
  Type.Object({
    type: Type.Literal("tableCell", { default: "tableCell" }),
    attrs: Type.Optional(TableBaseCellSchema),
    content: Type.Array(
      Type.Union([
        Type.Ref(ParagraphSchema),
        Type.Ref(OrderedListSchema),
        Type.Ref(UnorderedListSchema),
      ]),
      {
        title: "Table cell contents",
        description: "The contents of the table cell",
        minItems: 1,
      },
    ),
  }),
)

const TableHeaderCellSchema = Type.Object({
  type: Type.Literal("tableHeader", { default: "tableHeader" }),
  attrs: Type.Optional(TableBaseCellSchema),
  content: Type.Array(Type.Ref(ParagraphSchema), {
    title: "Table header cell contents",
    description: "The contents of the table header cell",
    minItems: 1,
  }),
})

const TableContentRowSchema = Type.Object(
  {
    type: Type.Literal("tableRow", { default: "tableRow" }),
    content: Type.Array(Type.Union([TableCellSchema, TableHeaderCellSchema]), {
      title: "Table cells",
      minItems: 1,
    }),
  },
  {
    title: "Table row",
  },
)

const TableHeaderRowSchema = Type.Object(
  {
    type: Type.Literal("tableRow", { default: "tableRow" }),
    content: Type.Array(TableHeaderCellSchema, {
      title: "Table header cells",
      minItems: 1,
    }),
  },
  {
    title: "Table header row",
  },
)

export const TableSchema = Type.Object(
  {
    type: Type.Literal("table", { default: "table" }),
    attrs: Type.Object({
      caption: IsomerString({
        title: "Table caption",
        description: "The caption of the table",
      }),
      showCaption: Type.Optional(
        Type.Boolean({
          title: "Show table caption",
          description:
            "Whether the caption is visible. Hidden captions are still read by screen readers.",
          default: true,
        }),
      ),
      columnWidths: Type.Optional(
        Type.Union(
          [
            Type.Null(),
            Type.Array(Type.Integer(), {
              title: "Column widths",
              description: `Whole-pixel width of each column, in order. Omitted, null, a length that does not match the column count, or a non-numeric entry means automatic layout. Rendered widths are clamped to ${TABLE_COLUMN_MIN_WIDTH_PX}-${TABLE_COLUMN_MAX_WIDTH_PX}px.`,
            }),
          ],
          {
            description:
              "Omitted or invalid data means automatic column layout.",
          },
        ),
      ),
    }),
    content: Type.Array(
      Type.Union([TableHeaderRowSchema, TableContentRowSchema]),
      {
        title: "Table rows",
        minItems: 1,
      },
    ),
  },
  {
    $id: "components-native-table",
    title: "Table component",
  },
)

export type TableProps = Static<typeof TableSchema> & {
  site: IsomerSiteProps
}
