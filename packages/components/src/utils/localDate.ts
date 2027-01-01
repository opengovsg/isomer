export const MONTHS = [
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
]

const padYear = (date: Date): string =>
  String(date.getFullYear()).padStart(4, "0")

export const createLocalDate = (
  year: number,
  monthIndex: number,
  day: number,
): Date | null => {
  const date = new Date(0)
  date.setFullYear(year, monthIndex, day)
  date.setHours(0, 0, 0, 0)

  const isRealDate =
    year > 0 && date.getMonth() === monthIndex && date.getDate() === day
  return isRealDate ? date : null
}

export const parseIsoDate = (value: string): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)

  return (
    match &&
    createLocalDate(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  )
}

export const parseIsoDateOrDateTime = (value: string): Date =>
  parseIsoDate(value) ??
  new Date(/^\d{4}-\d{2}-\d{2}[T ]/.test(value) ? value : NaN)

export const formatLongDate = (date: Date): string =>
  `${date.getDate()} ${MONTHS[date.getMonth()]} ${padYear(date)}`

export const formatShortDate = (date: Date, includeYear = true): string => {
  const dayMonth = `${date.getDate()} ${MONTHS[date.getMonth()]?.slice(0, 3)}`
  return includeYear ? `${dayMonth} ${padYear(date)}` : dayMonth
}
