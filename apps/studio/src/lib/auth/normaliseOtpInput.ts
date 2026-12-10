import { OTP_LENGTH, OTP_PREFIX_ALPHABET, OTP_PREFIX_LENGTH } from "./constants"

const WHITESPACE = String.raw`\s`
const ZERO_WIDTH_CHARACTERS = String.raw`\u200B-\u200D\u2060\uFEFF`
const DASHES = String.raw`\-\u2010-\u2015`
const SEPARATOR_PUNCTUATION = String.raw`_.\u00B7`

const IGNORED_CHARACTERS = new RegExp(
  `[${WHITESPACE}${ZERO_WIDTH_CHARACTERS}${DASHES}${SEPARATOR_PUNCTUATION}]`,
  "g",
)

const isPrefix = (value: string) =>
  [...value].every((char) => OTP_PREFIX_ALPHABET.includes(char))

export const normaliseOtpInput = (raw: string): string => {
  const cleaned = raw.toUpperCase().replace(IGNORED_CHARACTERS, "")

  const hasPastedPrefix =
    cleaned.length === OTP_PREFIX_LENGTH + OTP_LENGTH &&
    isPrefix(cleaned.slice(0, OTP_PREFIX_LENGTH))

  const token = hasPastedPrefix ? cleaned.slice(OTP_PREFIX_LENGTH) : cleaned

  return token.slice(0, OTP_LENGTH)
}
