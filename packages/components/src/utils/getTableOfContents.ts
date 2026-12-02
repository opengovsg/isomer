import type { HeadingLink } from "~/interfaces/internal/TableOfContents"
import type { IsomerComponent, IsomerSiteProps } from "~/types"

import { getPlainTextFromAst } from "./getPlainTextFromAst"

// Generates the table of contents given the blocks of the page
export const getTableOfContents = (
  _site: IsomerSiteProps,
  content: IsomerComponent[],
): HeadingLink[] => {
  return content.flatMap((block) => {
    if (
      (block.type === "infocards" ||
        block.type === "infocols" ||
        block.type === "infopic" ||
        block.type === "keystatistics" ||
        block.type === "steps") &&
      block.title
    ) {
      return [
        {
          content: block.title,
          anchorLink: `#${block.id}`,
        },
      ]
    }

    if (block.type === "prose" && block.content) {
      const result = []

      for (const component of block.content) {
        if (component.type === "heading" && component.attrs.level === 2) {
          const headingText = getPlainTextFromAst(component.content, " ")
            .replace(/\s+/g, " ")
            .trim()

          if (headingText) {
            result.push({
              content: headingText,
              anchorLink: "#" + component.attrs.id,
            })
          }
        }
      }

      return result
    }

    return []
  })
}
