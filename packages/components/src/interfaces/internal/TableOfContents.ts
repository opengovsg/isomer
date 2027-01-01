import type { Static } from "@sinclair/typebox"
import { Type } from "@sinclair/typebox"

export interface HeadingLink {
  content: string
  anchorLink: string
}

export interface TableOfContentsProps {
  items: HeadingLink[]
}

// How every page with a table of contents shows it (Content, Index and
// Database layouts). "box" is the original block above the page content;
// "bar" is a sticky row of links that turns into an "On this page" menu when
// the links do not fit on one line. Optional and defaulting to "box", so
// existing site configs keep today's behaviour.
export const TABLE_OF_CONTENTS_DISPLAY_OPTIONS = {
  Box: "box",
  Bar: "bar",
} as const

export type TableOfContentsDisplay =
  (typeof TABLE_OF_CONTENTS_DISPLAY_OPTIONS)[keyof typeof TABLE_OF_CONTENTS_DISPLAY_OPTIONS]

export const DEFAULT_TABLE_OF_CONTENTS_DISPLAY: TableOfContentsDisplay =
  TABLE_OF_CONTENTS_DISPLAY_OPTIONS.Box

export const TableOfContentsSettingsSchema = Type.Object({
  tableOfContents: Type.Optional(
    Type.Object({
      display: Type.Union(
        [
          Type.Literal(TABLE_OF_CONTENTS_DISPLAY_OPTIONS.Box),
          Type.Literal(TABLE_OF_CONTENTS_DISPLAY_OPTIONS.Bar),
        ],
        { default: DEFAULT_TABLE_OF_CONTENTS_DISPLAY },
      ),
    }),
  ),
})

export type TableOfContentsSettings = Static<
  typeof TableOfContentsSettingsSchema
>
