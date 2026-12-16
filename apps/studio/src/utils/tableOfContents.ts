import type { IsomerComponent } from "@opengovsg/isomer-components"

// Types only from the components package: the API loads this file, and the
// package's getTableOfContents pulls in isomorphic-dompurify, which crashes
// every API route on Vercel previews (see ~/lib/server-dom-purify). The tests
// check that the entries here match getTableOfContents.

// Layouts that show a table of contents. Collection and Article pages have
// none, so the site-wide setting does not change them.
export const TABLE_OF_CONTENTS_LAYOUTS: readonly string[] = [
  "content",
  "index",
  "database",
]

// Same rule as the layouts: the table of contents shows from 2 entries.
export const MIN_TABLE_OF_CONTENTS_ENTRIES = 2

type ProseContent = NonNullable<
  Extract<IsomerComponent, { type: "prose" }>["content"]
>
type HeadingContent = Extract<
  ProseContent[number],
  { type: "heading" }
>["content"]

// A heading's plain text, with hard breaks as spaces. Of the HTML references
// that text can hold, only "&nbsp;" is decoded: it can make a heading blank.
const getHeadingText = (content: HeadingContent): string =>
  (content ?? [])
    .map((node) => (node.type === "text" ? node.text : " "))
    .join("")
    .replaceAll("&nbsp;", " ")
    .replace(/\s+/g, " ") // Any run of whitespace becomes one space
    .trim()

// The text of each entry, in page order.
export const getTableOfContentsEntries = (
  content: IsomerComponent[],
): string[] =>
  content
    .flatMap((block) => {
      switch (block.type) {
        case "infocards":
        case "infocols":
        case "infopic":
        case "keystatistics":
        case "steps":
          return [block.title ?? ""]
        case "prose":
          return (block.content ?? []).flatMap((node) =>
            node.type === "heading" && node.attrs.level === 2
              ? [getHeadingText(node.content)]
              : [],
          )
        default:
          return []
      }
    })
    .filter((entry) => entry !== "")

// Whether a page shows a table of contents on the live site.
export const getHasTableOfContents = (
  layout: string,
  content: IsomerComponent[],
): boolean =>
  TABLE_OF_CONTENTS_LAYOUTS.includes(layout) &&
  getTableOfContentsEntries(content).length >= MIN_TABLE_OF_CONTENTS_ENTRIES
