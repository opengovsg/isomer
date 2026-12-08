import type { IsomerComponent } from "@opengovsg/isomer-components"
import type { NEW_PAGE_LAYOUT_VALUES } from "~/schemas/page"
import { getComponentSchema, schema } from "@opengovsg/isomer-components"
import {
  ARTICLE_ALLOWED_BLOCKS,
  BLOCK_TO_META,
  CONTENT_ALLOWED_BLOCKS,
  DATABASE_ALLOWED_BLOCKS,
  DEFAULT_BLOCKS,
} from "~/components/PageEditor/constants"

import { createDefaultPage } from "../page/page.service"

type ComponentType = IsomerComponent["type"]

// Layouts of ordinary pages, the only ones update_page edits.
export type EditableLayout = (typeof NEW_PAGE_LAYOUT_VALUES)[number]

// The blocks Studio's editor offers per layout, so agents write pages editors
// can keep editing.
const ALLOWED_BLOCKS = {
  content: CONTENT_ALLOWED_BLOCKS,
  article: ARTICLE_ALLOWED_BLOCKS,
  database: DATABASE_ALLOWED_BLOCKS,
} satisfies Record<EditableLayout, typeof CONTENT_ALLOWED_BLOCKS>

// The editor's accordion starter has no body, which the schema rejects.
const EXAMPLE_OVERRIDES: Partial<Record<ComponentType, IsomerComponent>> = {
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

export const getComponentExample = (type: ComponentType) =>
  EXAMPLE_OVERRIDES[type] ??
  (DEFAULT_BLOCKS as Partial<Record<ComponentType, unknown>>)[type]

export const listComponents = (layout: EditableLayout) => ({
  layout,
  pageExample: createDefaultPage({ layout }),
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
