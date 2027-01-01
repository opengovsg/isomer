import {
  ALT_TEXT_REGEX_PATTERN,
  NO_STYLIZED_UNICODE_REGEX,
} from "@opengovsg/isomer-components"

const allowedTextPattern = new RegExp(NO_STYLIZED_UNICODE_REGEX)
const altTextPattern = new RegExp(ALT_TEXT_REGEX_PATTERN)

// Characters Postgres jsonb or HTML can't hold: control characters other than
// tab and newline, and halves of surrogate pairs with no partner.
const UNSTORABLE_CHARACTERS =
  // oxlint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000B-\u001F\u007F]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g

const mapRange = (
  first: string,
  last: string,
  toText: (offset: number) => string,
) => {
  const start = first.codePointAt(0) ?? 0
  const end = last.codePointAt(0) ?? 0
  return Array.from(
    { length: end - start + 1 },
    (_, offset) =>
      [String.fromCodePoint(start + offset), toText(offset)] as const,
  )
}
const toLetter = (offset: number) => String.fromCharCode(65 + offset)

const REPLACEMENTS_THAT_NFKC_LACKS = new Map<string, string>([
  ...mapRange("⓫", "⓴", (offset) => String(offset + 11)),
  ...mapRange("⓵", "⓾", (offset) => String(offset + 1)),
  ["⓿", "0"],
  ...mapRange("🅐", "🅩", toLetter),
  ...mapRange("🅰", "🆉", toLetter),
])

export const cleanText = (text: string, removed?: Set<string>): string => {
  const storable = text.replace(UNSTORABLE_CHARACTERS, "")
  if (allowedTextPattern.test(storable)) return storable

  return Array.from(storable, (character) => {
    if (allowedTextPattern.test(character)) return character

    const replacement =
      REPLACEMENTS_THAT_NFKC_LACKS.get(character) ?? character.normalize("NFKC")
    if (allowedTextPattern.test(replacement)) return replacement

    removed?.add(character)
    return ""
  }).join("")
}

export const cleanLine = (text: string, removed?: Set<string>): string =>
  cleanText(text, removed).replace(/\s+/g, " ").trim()

export const toValidAltText = (
  alt: string | undefined,
  removed?: Set<string>,
): string | undefined => {
  const cleaned = cleanLine(alt ?? "", removed)
  return altTextPattern.test(cleaned) ? cleaned : undefined
}
