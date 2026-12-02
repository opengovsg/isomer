import type { HardBreakProps } from "~/interfaces"
import type { TextProps } from "~/interfaces/native/Text"

export const getPlainTextFromAst = (
  content?: (HardBreakProps | TextProps)[],
  hardBreak = "",
): string => {
  if (!content?.length) {
    return ""
  }

  return content
    .map((node) => (node.type === "hardBreak" ? hardBreak : node.text))
    .join("")
}
