import { createLocalDate, MONTHS } from "./localDate"

const SUPPORTED_DATE_PATTERNS = [
  /^(?<day>\d{1,2})\/(?<month>\d{1,2})\/(?<year>\d{1,4})\s*$/,
  /^(?<day>\d{1,2}) (?<month>[a-z]+) (?<year>\d{1,4})\s*$/i,
  /^(?<year>\d{1,4})-(?<month>\d{1,2})-(?<day>\d{1,2})\s*$/,
]

const parseMonthIndex = (month = ""): number =>
  /^\d/.test(month)
    ? Number(month) - 1
    : MONTHS.findIndex((name) =>
        [name, name.slice(0, 3)].some(
          (candidate) => candidate.toLowerCase() === month.toLowerCase(),
        ),
      )

const parseUtcTimestamp = (dateString: string): Date | null => {
  const instant = new Date(dateString)
  const isSupportedTimestamp =
    /^.{19}\.\d{1,3}Z\s*$/.test(dateString) &&
    !Number.isNaN(instant.getTime()) &&
    instant.toISOString().startsWith(dateString.slice(0, 19))

  if (!isSupportedTimestamp) {
    return null
  }

  const currentOffsetMs = new Date().getTimezoneOffset() * 60 * 1000
  const shifted = new Date(instant.getTime() - currentOffsetMs)
  return new Date(shifted.toISOString().replace("Z", ""))
}

export const getParsedDate = (dateString: string): Date => {
  for (const pattern of SUPPORTED_DATE_PATTERNS) {
    const groups = pattern.exec(dateString)?.groups
    if (groups) {
      return (
        createLocalDate(
          Number(groups.year),
          parseMonthIndex(groups.month),
          Number(groups.day),
        ) ?? new Date()
      )
    }
  }

  return parseUtcTimestamp(dateString) ?? new Date()
}
