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
  const lowerText = text.toLowerCase()
  const isHighlighted = Array<boolean>(text.length).fill(false)

  for (const term of searchTerms) {
    if (!term) {
      continue
    }

    const lowerTerm = term.toLowerCase()
    for (
      let index = lowerText.indexOf(lowerTerm);
      index !== -1;
      index = lowerText.indexOf(lowerTerm, index + 1)
    ) {
      if (index === 0 || text[index - 1] === separator) {
        isHighlighted.fill(true, index, index + lowerTerm.length)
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
