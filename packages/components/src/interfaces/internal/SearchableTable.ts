import type { Static } from "@sinclair/typebox"
import { Type } from "@sinclair/typebox"
import { NO_STYLIZED_UNICODE_REGEX } from "~/utils/validation"

import { ARRAY_RADIO_FORMAT } from "../format"
import { DgsDataSourceSchema, NativeDataSourceSchema } from "../integration"
import { IsomerString } from "../primitives/IsomerString"

const BaseSearchableTableSchema = Type.Object({
  title: Type.Optional(
    IsomerString({
      title: "Title",
      description: "The title of the table",
    }),
  ),
})

// Not IsomerString: its per-cell `errorMessage` block makes validating a
// 100k-row table cost ~4GB (V8 tries to optimise Ajv's single giant validator).
const TableCellString = Type.String({ pattern: NO_STYLIZED_UNICODE_REGEX })

const NativeSearchableTableSchema = Type.Intersect(
  [
    NativeDataSourceSchema,
    Type.Object({
      headers: Type.Array(Type.Union([TableCellString, Type.Number()])),
      items: Type.Array(
        Type.Array(Type.Union([TableCellString, Type.Number()])),
      ),
    }),
  ],
  {
    title: "Native", // TODO: think of a better title that makes sense for user
    format: "hidden",
    readOnly: true, // currently we don't support this for Studio users
  },
)

const DGSSearchableTableSchema = Type.Intersect(
  [
    DgsDataSourceSchema,
    Type.Object({
      headers: Type.Optional(
        Type.Array(
          Type.Object({
            key: Type.String({
              title: "Key",
              description: "Column name in DGS table",
            }),
            label: Type.Optional(
              IsomerString({
                title: "Label",
                description: "Rename the column's header",
              }),
            ),
          }),
          {
            format: "hidden",
            readOnly: true, // don't want to expose this to Studio users yet
          },
        ),
      ),
    }),
  ],
  {
    title: "DGS (data.gov.sg)",
  },
)

export const SearchableTableSchema = Type.Intersect(
  [
    BaseSearchableTableSchema,
    Type.Union([NativeSearchableTableSchema, DGSSearchableTableSchema], {
      title: "Data source",
      format: ARRAY_RADIO_FORMAT,
    }),
  ],
  {
    title: "Database",
    description: "Displays a table with search and pagination functionality.",
  },
)

type BaseSearchableTableClientProps = Static<typeof BaseSearchableTableSchema>

// note: ideally we should not pass entire "site" object to the client component
// as it can be quite large and increase page size
// but since this is not a common component, we will allow it for now :(
export type SearchableTableClientProps = BaseSearchableTableClientProps &
  Pick<NativeSearchableTableProps, "headers"> & {
    items: {
      row: NativeSearchableTableProps["items"][number]
      key: string
    }[]
  } & {
    isLoading?: boolean
    isError?: boolean
  }

export type NativeSearchableTableProps = BaseSearchableTableClientProps &
  Static<typeof NativeSearchableTableSchema>

export type DGSSearchableTableProps = BaseSearchableTableClientProps &
  Static<typeof DGSSearchableTableSchema>

export type SearchableTableProps = Static<typeof SearchableTableSchema>
