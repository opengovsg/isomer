import { createLocalDate, parseEnglishMonth, parseIsoDate } from "./localDate"

// Slash-delimited day/month/year ("dd/MM/yyyy"): exact 2-digit day and month
// with 4-digit year, matching legacy content date strings.
const SLASH_DATE_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/

// Day followed by English short or full month name and 4-digit year
// ("d MMM yyyy", "dd MMM yyyy", "d MMMM yyyy", "dd MMMM yyyy").
const NAMED_MONTH_DATE_RE = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/

// ISO 8601 UTC timestamp with millisecond precision ("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'").
// Captures each component so impossible calendar dates and out-of-range clock
// values are rejected instead of rolling over in `new Date(str)`.
const ISO_TIMESTAMP_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})\.(\d{3})Z$/

const parseIsoTimestamp = (dateString: string): Date | null => {
  const match = ISO_TIMESTAMP_RE.exec(dateString)
  if (!match) {
    return null
  }

  const year = Number(match[1])
  const monthIndex = Number(match[2]) - 1
  const day = Number(match[3])
  const hours = Number(match[4])
  const minutes = Number(match[5])
  const seconds = Number(match[6])
  const milliseconds = Number(match[7])

  if (hours >= 24 || minutes >= 60 || seconds >= 60) {
    return null
  }

  const date = new Date(0)
  date.setUTCFullYear(year, monthIndex, day)
  date.setUTCHours(hours, minutes, seconds, milliseconds)

  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === monthIndex &&
    date.getUTCDate() === day
    ? date
    : null
}

export const getParsedDate = (dateString: string): Date => {
  const slashMatch = SLASH_DATE_RE.exec(dateString)
  if (slashMatch) {
    const parsed = createLocalDate(
      Number(slashMatch[3]),
      Number(slashMatch[2]) - 1,
      Number(slashMatch[1]),
    )
    if (parsed) {
      return parsed
    }
  }

  const namedMatch = NAMED_MONTH_DATE_RE.exec(dateString)
  if (namedMatch?.[2]) {
    const monthIndex = parseEnglishMonth(namedMatch[2])
    if (monthIndex !== null) {
      const parsed = createLocalDate(
        Number(namedMatch[3]),
        monthIndex,
        Number(namedMatch[1]),
      )
      if (parsed) {
        return parsed
      }
    }
  }

  const isoDate = parseIsoDate(dateString)
  if (isoDate) {
    return isoDate
  }

  const isoTimestamp = parseIsoTimestamp(dateString)
  if (isoTimestamp) {
    return isoTimestamp
  }

  return new Date()
}
