interface TextSegment {
  text: string
  isHighlighted: boolean
}

// Mirrors the server search, where a term matches at the start of the text or right after
// `separator` (" " for titles, "-" for slugs):
// ("dc24-01", ["01"], "-") -> [{ "dc24-", false }, { "01", true }]
export const getHighlightedSegments = (
  text: string,
  searchTerms: string[],
  separator: string,
): TextSegment[] => {
  const isHighlighted = Array<boolean>(text.length).fill(false)

  for (const term of searchTerms) {
    if (!term) {
      continue
    }

    // Compare slices of the original text: lowercasing the whole text can change its
    // length ("İ" -> "i̇"), which would shift offsets
    const lowerTerm = term.toLowerCase()
    for (let index = 0; index < text.length; index++) {
      if (index > 0 && text[index - 1] !== separator) {
        continue
      }

      if (text.slice(index, index + term.length).toLowerCase() === lowerTerm) {
        isHighlighted.fill(true, index, index + term.length)
      }
    }
  }

  const segments: TextSegment[] = []
  // Walk UTF-16 code units, the same units indexOf returns, so emoji stay intact when rejoined
  for (let index = 0; index < text.length; index++) {
    const char = text.charAt(index)
    const isCharHighlighted = !!isHighlighted[index]
    const lastSegment = segments.at(-1)
    if (lastSegment && lastSegment.isHighlighted === isCharHighlighted) {
      lastSegment.text += char
      continue
    }

    segments.push({ text: char, isHighlighted: isCharHighlighted })
  }

  return segments
}
