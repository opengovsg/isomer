import type {
  IsomerComponent,
  IsomerSchema,
} from "@opengovsg/isomer-components"
import { getComponentSchema, schema } from "@opengovsg/isomer-components"
import { countBy } from "lodash-es"
import {
  ARTICLE_ALLOWED_BLOCKS,
  BLOCK_TO_META,
  CONTENT_ALLOWED_BLOCKS,
  DATABASE_ALLOWED_BLOCKS,
  DEFAULT_BLOCKS,
  HOMEPAGE_ALLOWED_BLOCKS,
  INDEX_ALLOWED_BLOCKS,
} from "~/components/PageEditor/constants"
import { getChildrenPagesBlocks } from "~/features/editing-experience/utils/getChildrenPagesBlocks"
import { getIsHeroFirstBlock } from "~/features/editing-experience/utils/getIsHeroFirstBlock"
import { NEW_PAGE_LAYOUT_VALUES } from "~/schemas/page"

import { createCollectionIndexJson } from "../collection/collection.service"
import { createDefaultPage, createFolderIndexPage } from "../page/page.service"
import { PAGE_BLOB } from "../site/constants"

type ComponentType = IsomerComponent["type"]

// Layouts update_page saves: ordinary pages, the homepage, and folder and
// collection index pages.
export const EDITABLE_LAYOUTS = [
  ...NEW_PAGE_LAYOUT_VALUES,
  "homepage",
  "index",
  "collection",
] as const
export type EditableLayout = (typeof EDITABLE_LAYOUTS)[number]

// The blocks Studio's editor offers per layout, so agents write pages editors
// can keep editing. A collection page lists its items and never shows
// `content` (its schema expects it empty), so it offers none.
const ALLOWED_BLOCKS = {
  content: CONTENT_ALLOWED_BLOCKS,
  article: ARTICLE_ALLOWED_BLOCKS,
  database: DATABASE_ALLOWED_BLOCKS,
  homepage: HOMEPAGE_ALLOWED_BLOCKS,
  index: INDEX_ALLOWED_BLOCKS,
  collection: [],
} satisfies Record<EditableLayout, typeof CONTENT_ALLOWED_BLOCKS>

const getPageExample = (layout: EditableLayout) => {
  switch (layout) {
    case "homepage":
      return { ...PAGE_BLOB, content: [] }
    case "index":
      return createFolderIndexPage("Grants")
    case "collection":
      return createCollectionIndexJson("News")
    default:
      return createDefaultPage({ layout })
  }
}

// The editor's starters for these fail the schema: the accordion has no body,
// and the collection block waits for an editor to pick a collection.
const EXAMPLE_OVERRIDES: Partial<Record<ComponentType, IsomerComponent>> = {
  collectionblock: {
    type: "collectionblock",
    // The collection's siteId and ID, from list_folder.
    collectionReferenceLink: "[resource:1:2]",
    buttonLabel: "Read all latest news",
    displayThumbnail: true,
    displayCategory: true,
  },
  accordion: {
    type: "accordion",
    summary: "Who can apply",
    details: {
      type: "prose",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Singapore citizens aged 21 and above." },
          ],
        },
      ],
    },
  },
}

export const getAllowedComponentTypes = (layout: EditableLayout) =>
  ALLOWED_BLOCKS[layout].flatMap((section) => section.types)

const isEditableLayout = (layout: string): layout is EditableLayout =>
  (EDITABLE_LAYOUTS as readonly string[]).includes(layout)

/**
 * The editor's rules on which blocks a page may gain or lose. Blocks already in
 * the saved draft may stay, as they can in the editor, even if their layout no
 * longer offers them.
 */
export const findBlockRuleViolation = (
  page: IsomerSchema,
  saved?: IsomerSchema,
): string | undefined => {
  const allowed = new Set<string>(
    isEditableLayout(page.layout) ? getAllowedComponentTypes(page.layout) : [],
  )
  const savedCounts = countBy(saved?.content ?? [], "type")
  const added = Object.entries(countBy(page.content, "type"))
    .filter(
      ([type, count]) => !allowed.has(type) && count > (savedCounts[type] ?? 0),
    )
    .map(([type]) => type)
  if (added.length > 0) {
    return `Not available on ${page.layout} pages: ${added.join(", ")}. Choose from: ${[...allowed].join(", ")}`
  }

  const childrenPages = getChildrenPagesBlocks(page.content).length
  const savedChildrenPages = getChildrenPagesBlocks(saved?.content ?? []).length
  if (childrenPages > Math.max(1, savedChildrenPages)) {
    return "A page can have only one childrenpages block"
  }
  if (childrenPages < savedChildrenPages) {
    return "Keep the childrenpages block: set its isHidden to true to hide it"
  }

  if (
    saved &&
    getIsHeroFirstBlock(saved.layout, saved) &&
    !getIsHeroFirstBlock(page.layout, page)
  ) {
    return "Keep the hero as the homepage's first block"
  }

  return undefined
}

export const getComponentExample = (type: ComponentType) =>
  EXAMPLE_OVERRIDES[type] ??
  (DEFAULT_BLOCKS as Partial<Record<ComponentType, unknown>>)[type]

export const listComponents = (layout: EditableLayout) => ({
  layout,
  pageExample: getPageExample(layout),
  components: ALLOWED_BLOCKS[layout].flatMap(({ label: group, types }) =>
    types.map((type) => {
      const { label, description, usageText } = BLOCK_TO_META[type]
      return { type, group, label, description, usageText }
    }),
  ),
})

type JsonNode = Record<string, unknown>

const isNode = (value: unknown): value is JsonNode =>
  typeof value === "object" && value !== null

// Shared schemas (prose, paragraph, lists...) are referenced by `$id`.
const schemasById = new Map<string, JsonNode>()
const indexIds = (node: unknown) => {
  if (!isNode(node)) {
    return
  }
  if (typeof node.$id === "string") {
    schemasById.set(node.$id, node)
  }
  Object.values(node).forEach(indexIds)
}
indexIds(schema)

const collectRefs = (node: unknown, refs: Set<string>) => {
  if (!isNode(node)) {
    return
  }
  if (typeof node.$ref === "string") {
    refs.add(node.$ref)
  }
  Object.values(node).forEach((child) => collectRefs(child, refs))
}

/**
 * Each component's schema with only the shared definitions it references,
 * instead of the full ~1 MB page schema.
 */
export const getComponentSchemas = (
  types: ComponentType[],
  layout: EditableLayout,
) => {
  const refs = new Set<string>()
  const components = types.map((type) => {
    // getComponentSchema bundles every component's definition; drop them and
    // send only what this component references.
    const { components: _all, ...componentSchema } = getComponentSchema({
      component: type,
      layout,
    })
    collectRefs(componentSchema, refs)
    const { label, description, usageText } = BLOCK_TO_META[type]
    return {
      type,
      label,
      description,
      usageText,
      example: getComponentExample(type),
      schema: componentSchema,
    }
  })

  // Definitions reference each other (lists nest paragraphs and lists).
  const definitions: Record<string, JsonNode> = {}
  const pending = [...refs]
  for (let id = pending.pop(); id !== undefined; id = pending.pop()) {
    const definition = schemasById.get(id)
    if (definition === undefined || id in definitions) {
      continue
    }
    definitions[id] = definition
    const nested = new Set<string>()
    collectRefs(definition, nested)
    pending.push(...nested)
  }

  return { components, definitions }
}
