import { Text } from "@chakra-ui/react"
import { getHighlightedSegments } from "~/utils/getHighlightedSegments"

interface HighlightedTextProps {
  text: string
  searchTerms: string[]
  separator: string
}

// Renders inline spans, so the caller's Text decides typography and wrapping
export const HighlightedText = ({
  text,
  searchTerms,
  separator,
}: HighlightedTextProps) => {
  return getHighlightedSegments(text, searchTerms, separator).map(
    (segment, index) =>
      segment.isHighlighted ? (
        <Text
          key={index}
          as="span"
          backgroundColor="interaction.main-subtle.default"
          borderRadius="base"
        >
          {segment.text}
        </Text>
      ) : (
        segment.text
      ),
  )
}
