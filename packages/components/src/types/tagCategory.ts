import type { DateFilterSchemaType, TextFilterSchemaType } from "./page"
import { TAG_CATEGORY_TYPE } from "./constants"

type TagCategory = TextFilterSchemaType | DateFilterSchemaType

export const isDateFilter = (
  category: TagCategory,
): category is DateFilterSchemaType => category.type === TAG_CATEGORY_TYPE.Date

// Legacy text filters omit `type`; date filters always set `type: "date"`.
export const isTextFilter = (
  category: TagCategory,
): category is TextFilterSchemaType => category.type !== TAG_CATEGORY_TYPE.Date
