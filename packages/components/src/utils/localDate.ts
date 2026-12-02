const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const

const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const

// Strict ISO calendar date ("YYYY-MM-DD"): 4-digit year, 2-digit month, 2-digit
// day. Rejects timestamps, single-digit fields, and trailing characters.
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

const pad2 = (value: number): string => String(value).padStart(2, "0")

export const createLocalDate = (
  year: number,
  monthIndex: number,
  day: number,
): Date | null => {
  const date = new Date(0)
  date.setHours(0, 0, 0, 0)
  date.setFullYear(year, monthIndex, day)

  return date.getFullYear() === year &&
    date.getMonth() === monthIndex &&
    date.getDate() === day
    ? date
    : null
}

// Parses "YYYY-MM-DD" as local midnight (unlike `new Date(str)` which parses as
// UTC midnight) and rejects rolled-over calendar dates such as 2026-02-30.
export const parseIsoDate = (value: string): Date | null => {
  const match = ISO_DATE_RE.exec(value)
  if (!match) {
    return null
  }

  return createLocalDate(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  )
}

export const formatIsoDate = (date: Date): string =>
  `${String(date.getFullYear()).padStart(4, "0")}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`

export const formatLongDate = (date: Date): string =>
  `${date.getDate()} ${MONTHS_LONG[date.getMonth()]} ${date.getFullYear()}`

export const formatShortDate = (date: Date, includeYear = true): string => {
  const dayMonth = `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`
  return includeYear ? `${dayMonth} ${date.getFullYear()}` : dayMonth
}

export const parseEnglishMonth = (token: string): number | null => {
  const lower = token.toLowerCase()
  for (let i = 0; i < MONTHS_SHORT.length; i++) {
    if (
      MONTHS_SHORT[i]?.toLowerCase() === lower ||
      MONTHS_LONG[i]?.toLowerCase() === lower
    ) {
      return i
    }
  }
  return null
}
