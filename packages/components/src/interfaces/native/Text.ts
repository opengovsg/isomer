import type { Static } from "@sinclair/typebox"
import { Type } from "@sinclair/typebox"
import { LINK_HREF_PATTERN } from "~/utils/validation"

import { IsomerString } from "../primitives/IsomerString"

const BoldMarkSchema = Type.Object(
  {
    type: Type.Literal("bold", { default: "bold" }),
  },
  {
    title: "Bold",
  },
)

const ItalicMarkSchema = Type.Object(
  {
    type: Type.Literal("italic", { default: "italic" }),
  },
  {
    title: "Italic",
  },
)

const BaseLinkMarkSchema = Type.Object(
  {
    type: Type.Literal("link", { default: "link" }),
    attrs: Type.Object({
      target: Type.Optional(
        Type.Union([
          Type.Literal("_self"),
          Type.Literal("_blank"),
          Type.Literal(""),
        ]),
      ),
      // NOTE: The href given by tiptap here
      // https://github.com/ueberdosis/tiptap/blob/main/packages/extension-link/src/link.ts
      // defaults to `null` href
      href: Type.Union([
        Type.String({ pattern: LINK_HREF_PATTERN }),
        Type.Null(),
      ]),
    }),
  },
  {
    title: "Hyperlink",
  },
)

const LinkMarkSchema =
  Type.Unsafe<Static<typeof BaseLinkMarkSchema>>(BaseLinkMarkSchema)

const StrikeMarkSchema = Type.Object(
  {
    type: Type.Literal("strike", { default: "strike" }),
  },
  {
    title: "Strikethrough",
  },
)

const SubscriptMarkSchema = Type.Object(
  {
    type: Type.Literal("subscript", { default: "subscript" }),
  },
  {
    title: "Subscript",
  },
)

const SuperscriptMarkSchema = Type.Object(
  {
    type: Type.Literal("superscript", { default: "superscript" }),
  },
  {
    title: "Superscript",
  },
)

const UnderlineMarkSchema = Type.Object(
  {
    type: Type.Literal("underline", { default: "underline" }),
  },
  {
    title: "Underline",
  },
)

const TextValueSchema = IsomerString()

export const PlainTextSchema = Type.Object(
  {
    type: Type.Literal("text", { default: "text" }),
    text: TextValueSchema,
  },
  {
    title: "Text content",
    // Studio's heading editor allows no marks.
    additionalProperties: false,
  },
)

export const TextSchema = Type.Object(
  {
    type: Type.Literal("text", { default: "text" }),
    marks: Type.Optional(
      Type.Array(
        Type.Union([
          BoldMarkSchema,
          ItalicMarkSchema,
          LinkMarkSchema,
          StrikeMarkSchema,
          SubscriptMarkSchema,
          SuperscriptMarkSchema,
          UnderlineMarkSchema,
        ]),
      ),
    ),
    text: TextValueSchema,
  },
  {
    title: "Text content",
  },
)

type BoldMark = Static<typeof BoldMarkSchema>
type ItalicMark = Static<typeof ItalicMarkSchema>
type LinkMark = Static<typeof LinkMarkSchema>
type StrikeMark = Static<typeof StrikeMarkSchema>
type SubscriptMark = Static<typeof SubscriptMarkSchema>
type SuperscriptMark = Static<typeof SuperscriptMarkSchema>
type UnderlineMark = Static<typeof UnderlineMarkSchema>

export type Marks =
  | BoldMark
  | ItalicMark
  | LinkMark
  | StrikeMark
  | SubscriptMark
  | SuperscriptMark
  | UnderlineMark

export type TextProps = Static<typeof TextSchema>
