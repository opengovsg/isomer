import type { IsomerComponentTypes } from "./components"

// The blocks Studio's block picker offers per page type. The page schema
// accepts these per layout, so content stays editable in Studio.
export interface AllowedBlockSection {
  label: string
  types: IsomerComponentTypes[]
}

export const ARTICLE_ALLOWED_BLOCKS: AllowedBlockSection[] = [
  {
    label: "Basic content blocks",
    types: [
      "prose",
      "image",
      "accordion",
      "callout",
      "blockquote",
      "imagegallery",
      "button",
    ],
  },
  { label: "Embed external content", types: ["map", "video"] },
]

export const CONTENT_ALLOWED_BLOCKS: AllowedBlockSection[] = [
  {
    label: "Basic content blocks",
    types: [
      "prose",
      "image",
      "accordion",
      "callout",
      "blockquote",
      "contentpic",
      "infobar",
      "imagegallery",
      "button",
    ],
  },
  {
    label: "Add a new section",
    types: ["infocards", "infocols", "keystatistics", "steps", "timeline"],
  },
  { label: "Embed external content", types: ["map", "video", "formsg"] },
]

export const INDEX_ALLOWED_BLOCKS: AllowedBlockSection[] = [
  { label: "Auto-link pages", types: ["childrenpages"] },
  ...CONTENT_ALLOWED_BLOCKS,
]

export const DATABASE_ALLOWED_BLOCKS: AllowedBlockSection[] =
  CONTENT_ALLOWED_BLOCKS

export const HOMEPAGE_ALLOWED_BLOCKS: AllowedBlockSection[] = [
  {
    label: "Add a new section",
    // TODO(ISOM-1552): Add back iframe component when implemented
    types: [
      "infocards",
      "keystatistics",
      "infocols",
      "steps",
      "infopic",
      "infobar",
      "blockquote",
      "collectionblock",
      "logocloud",
      "antiscambanner",
    ],
  },
]

// Isomer admins add these through the raw JSON editor; the picker never offers
// them, so every layout with content accepts them.
export const ADMIN_ONLY_BLOCKS: IsomerComponentTypes[] = [
  "iframe",
  "audio",
  "dynamicdatabanner",
  "contactinformation",
  "dynamiccomponentlist",
]
