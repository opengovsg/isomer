import type { DateFilterDisplayEntry } from "~/interfaces/internal/DateFilter"
import type { ArticlePagePageProps, CollectionPagePageProps } from "~/types"
import { isDateFilter } from "~/types/tagCategory"
import { formatShortDate, parseIsoDateOrDateTime } from "~/utils/localDate"

import { buildDateFilterStatusLabels } from "./buildDateFilterStatusLabels"

interface GetDateFilterDisplayEntriesResult {
  dateFilterDisplayEntries: DateFilterDisplayEntry[] | undefined
}

const parseDateFilterDate = (value: string): Date => {
  const date = parseIsoDateOrDateTime(value)
  if (Number.isNaN(date.getTime())) {
    throw new RangeError(`Invalid ISO date: ${value}`)
  }
  return date
}

const formatDateFilterDateText = (
  dateStr: string,
  endDateStr?: string,
): string => {
  const date = parseDateFilterDate(dateStr)

  if (!endDateStr) {
    return formatShortDate(date)
  }

  const endDate = parseDateFilterDate(endDateStr)

  if (date.toDateString() === endDate.toDateString()) {
    return formatShortDate(date)
  }

  const sameYear = date.getFullYear() === endDate.getFullYear()

  return `${formatShortDate(date, !sameYear)} - ${formatShortDate(endDate)}`
}

// NOTE: Shared by getCollectionItems (cards) and Article (article header) so both
// derive display-ready date filter entries from `dateTagged` + `tagCategories`.
export const getDateFilterDisplayEntries = (
  dateTagged: ArticlePagePageProps["dateTagged"],
  tagCategories: CollectionPagePageProps["tagCategories"],
): GetDateFilterDisplayEntriesResult => {
  if (!dateTagged?.length || !tagCategories) {
    return { dateFilterDisplayEntries: undefined }
  }

  const dateCategories = tagCategories.filter(isDateFilter)
  const dateFilterDisplayEntries: DateFilterDisplayEntry[] = []

  dateTagged.forEach((value) => {
    const category = dateCategories.find(({ id }) => id === value.id)
    if (!category) {
      return
    }

    dateFilterDisplayEntries.push({
      id: category.id,
      label: category.label,
      dateText: formatDateFilterDateText(value.date, value.endDate),
      date: value.date,
      endDate: value.endDate,
      statusLabels: buildDateFilterStatusLabels(category.statusLabels),
    })
  })

  if (dateFilterDisplayEntries.length === 0) {
    return { dateFilterDisplayEntries: undefined }
  }

  return { dateFilterDisplayEntries }
}
