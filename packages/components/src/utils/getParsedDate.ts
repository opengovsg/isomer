import { isMatch, parse } from "date-fns"

const TIMEZONE_DATE_FORMAT = "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'"
const SUPPORTED_DATE_FORMATS = [
  "dd/MM/yyyy",
  "d MMM yyyy",
  "d MMMM yyyy",
  "dd MMM yyyy",
  "dd MMMM yyyy",
  "yyyy-MM-dd",
  TIMEZONE_DATE_FORMAT,
]

// Whether getParsedDate can read the string, rather than falling back to today.
export const isSupportedDateString = (dateString: string) =>
  SUPPORTED_DATE_FORMATS.some((format) => isMatch(dateString, format))

const DAY = "(0[1-9]|[12]\\d|3[01])"
const MONTH = "(0[1-9]|1[0-2])"
// MMM and MMMM names; date-fns also reads a lower-case first letter.
const MONTH_NAME =
  "([Jj]an(uary)?|[Ff]eb(ruary)?|[Mm]ar(ch)?|[Aa]pr(il)?|[Mm]ay|[Jj]une?|[Jj]uly?|[Aa]ug(ust)?|[Ss]ep(tember)?|[Oo]ct(ober)?|[Nn]ov(ember)?|[Dd]ec(ember)?)"
const ISO_DATE = `\\d{4}-${MONTH}-${DAY}`

// SUPPORTED_DATE_FORMATS with real day and month ranges, or "" for a cleared
// date field. Days a month lacks, such as 31/02, are left to the parser.
export const DATE_PATTERN = [
  "^$",
  `^${DAY}\\/${MONTH}\\/\\d{4}$`,
  `^(0?[1-9]|[12]\\d|3[01]) ${MONTH_NAME} \\d{4}$`,
  `^${ISO_DATE}$`,
  `^${ISO_DATE}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$`,
].join("|")

export const DATE_ERROR_MESSAGE = { pattern: "must be a date as DD/MM/YYYY" }

// What Studio's date filter picker saves, and the renderer reads with
// parseISO.
export const ISO_DATE_PATTERN = `^${ISO_DATE}$`

export const ISO_DATE_ERROR_MESSAGE = {
  pattern: "must be a date as YYYY-MM-DD",
}

export const getParsedDate = (dateString: string) => {
  const parsedDate = SUPPORTED_DATE_FORMATS.reduce<Date | undefined>(
    (acc, format) => {
      if (acc) {
        // Date has already been parsed by an earlier format
        return acc
      }

      try {
        if (isMatch(dateString, format)) {
          let offsetDate = dateString
          if (format === TIMEZONE_DATE_FORMAT) {
            const localTimezoneOffsetInSeconds =
              new Date().getTimezoneOffset() * 60 * 1000

            offsetDate = new Date(
              new Date(dateString).getTime() - localTimezoneOffsetInSeconds,
            ).toISOString()
          }
          return parse(offsetDate, format, new Date())
        }
      } catch (e) {
        return new Date()
      }

      return acc
    },
    undefined,
  )

  if (parsedDate) {
    return parsedDate
  }

  return new Date()
}
