import type { HardBreakProps } from "~/interfaces"
import type { Marks, TextProps } from "~/interfaces/native/Text"
import type { IsomerSiteProps } from "~/types"
import DOMPurify from "isomorphic-dompurify"

import { getReferenceLinkHref } from "./getReferenceLinkHref"

// Same entities as the previous lodash escape/unescape. One pass, so "&amp;lt;" stays "&lt;".
const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}

const HTML_UNESCAPES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
}

const escape = (value: string | undefined) =>
  (value ?? "").replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char)

export const unescapeHtml = (value: string) =>
  value.replace(
    /&(?:amp|lt|gt|quot|#39);/g,
    (entity) => HTML_UNESCAPES[entity] ?? entity,
  )

type MarkTypes = Marks["type"]

const MARK_DOM_MAPPING: Record<MarkTypes, string> = {
  bold: "b",
  italic: "i",
  link: "a",
  strike: "s",
  subscript: "sub",
  superscript: "sup",
  underline: "u",
}

interface GetTextAsHtmlArgs {
  site: IsomerSiteProps
  content?: (HardBreakProps | TextProps)[]
  shouldHideEmptyHardBreak?: boolean
}

// Matches a character reference, e.g. "&nbsp;", "&#39;" or "&#x27;"
const CHARACTER_REFERENCE_REGEX = /&(?:#\d+|#x[\da-f]+|[a-z][a-z\d]*);/gi

// A valid reference decodes to at most two characters. An unknown name such as
// "&copycat;" only has its legacy prefix decoded ("©cat;"), so it is kept as typed.
const MAX_DECODED_REFERENCE_LENGTH = 2

// Decodes HTML into plain text, with hard breaks as spaces,
// e.g. "A &amp; B<br />C&reg;" -> "A & B C®"
export const getHtmlAsPlainText = (html: string) => {
  const fragment = DOMPurify.sanitize(html.replace(/<br\s*\/?>/gi, " "), {
    ALLOWED_TAGS: [],
    RETURN_DOM_FRAGMENT: true,
  })

  return fragment?.textContent ?? ""
}

// Stored text uses references such as "&nbsp;". Decode the valid ones before
// escaping, so the HTML parser never sees a raw reference it could misread.
// Text is undefined for invalid nodes such as a misspelt "hardbreak".
const decodeCharacterReferences = (text: string | undefined) =>
  (text ?? "").replace(CHARACTER_REFERENCE_REGEX, (reference) => {
    const decoded = getHtmlAsPlainText(reference)
    const isValid =
      decoded !== reference &&
      [...decoded].length <= MAX_DECODED_REFERENCE_LENGTH

    return isValid ? decoded : reference
  })

// Converts the text node with marks into the appropriate HTML
export const getTextAsHtml = ({
  site,
  content,
  shouldHideEmptyHardBreak,
}: GetTextAsHtmlArgs) => {
  if (!content) {
    // Note: We need to return a <br /> tag to ensure that the paragraph is not collapsed
    return shouldHideEmptyHardBreak ? "" : "<br />"
  }

  const output: string[] = []
  let previousNodeLinkMark: Marks | undefined = undefined

  // At every step, we will close off all marks except for links
  // First encounter with a link, always open it first before other marks
  // Close all other marks first before closing the link mark
  content.forEach((node) => {
    if (node.type === "hardBreak") {
      // Close off the existing link mark if it exists
      if (previousNodeLinkMark) {
        output.push(`</${MARK_DOM_MAPPING.link}>`)
        previousNodeLinkMark = undefined
      }

      output.push("<br />")
      return
    }

    const text = escape(decodeCharacterReferences(node.text))

    // A mark with no tag, such as old inline code, renders as plain text.
    const marks = node.marks?.filter((mark) => mark.type in MARK_DOM_MAPPING)
    const currentNodeLinkMark = marks?.find((mark) => mark.type === "link")
    const isSameLinkMark =
      previousNodeLinkMark === currentNodeLinkMark ||
      (previousNodeLinkMark?.type === "link" &&
        currentNodeLinkMark?.type === "link" &&
        previousNodeLinkMark.attrs.href === currentNodeLinkMark.attrs.href &&
        (previousNodeLinkMark.attrs.target || "_self") ===
          (currentNodeLinkMark.attrs.target || "_self"))
    const isLinkMarkNew = !isSameLinkMark

    // Close off the existing link mark if it is different
    if (isLinkMarkNew && !!previousNodeLinkMark) {
      output.push(`</${MARK_DOM_MAPPING.link}>`)
      previousNodeLinkMark = undefined
    }

    // If there are no marks, just push the text
    if (!marks) {
      output.push(text)
      return
    }

    if (isLinkMarkNew) {
      previousNodeLinkMark = currentNodeLinkMark

      // Sort such that the link mark is the first item
      marks.sort((a, b) => {
        if (a.type === "link") {
          return -1
        }

        return 1
      })

      marks.forEach((mark) => {
        if (mark.type === "link") {
          output.push(
            `<${MARK_DOM_MAPPING.link} target="${escape(mark.attrs.target || "_self")}" href="${escape(getReferenceLinkHref(mark.attrs.href ?? "", site.siteMapArray, site.assetsBaseUrl))}">`,
          )
        } else {
          output.push(`<${MARK_DOM_MAPPING[mark.type]}>`)
        }
      })
    } else {
      // Continue with the rest of the marks
      marks
        .filter((mark) => mark.type !== "link")
        .forEach((mark) => {
          output.push(`<${MARK_DOM_MAPPING[mark.type]}>`)
        })
    }

    // Push the text
    output.push(text)

    // Close off all marks except for links in reverse order
    const marksToClose = marks.filter((mark) => mark.type !== "link")
    while (marksToClose.length) {
      const mark = marksToClose.pop()

      if (!mark) {
        break
      }

      output.push(`</${MARK_DOM_MAPPING[mark.type]}>`)
    }
  })

  // Close off the last link mark if it exists
  // oxlint-disable-next-line @typescript-eslint/no-unnecessary-condition
  if (previousNodeLinkMark) {
    output.push(`</${MARK_DOM_MAPPING.link}>`)
  }

  return output.join("")
}
