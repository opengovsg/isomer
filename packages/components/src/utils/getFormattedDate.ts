import type { FormattedDate } from "~/types"

import { getParsedDate } from "./getParsedDate"
import { formatLongDate } from "./localDate"

// Standardise the format of dates displayed on the site
export const getFormattedDate = (dateString?: string): FormattedDate => {
  if (dateString === undefined) {
    return formatLongDate(new Date()) as FormattedDate
  }

  const date = getParsedDate(dateString)

  return formatLongDate(date) as FormattedDate
}
