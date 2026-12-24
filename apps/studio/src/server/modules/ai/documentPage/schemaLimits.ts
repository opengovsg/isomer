import type { IsomerComponent } from "@opengovsg/isomer-components"
import type { DocumentPageLayout } from "~/schemas/ai"
import {
  getComponentSchema,
  getLayoutPageSchema,
} from "@opengovsg/isomer-components"

type KeysOfUnion<T> = T extends unknown ? keyof T : never

interface SchemaNode {
  properties?: Record<string, SchemaNode>
  allOf?: SchemaNode[]
  anyOf?: SchemaNode[]
  oneOf?: SchemaNode[]
  minItems?: number
  maxItems?: number
  maxLength?: number
}

const findField = (
  node: SchemaNode | undefined,
  field: string,
): SchemaNode | undefined => {
  if (!node) return undefined
  if (node.properties?.[field]) return node.properties[field]
  const branches = [
    ...(node.allOf ?? []),
    ...(node.anyOf ?? []),
    ...(node.oneOf ?? []),
  ]
  for (const branch of branches) {
    const found = findField(branch, field)
    if (found) return found
  }
  return undefined
}

export const describeItemLimit = <T extends IsomerComponent["type"]>(
  component: T,
  field: KeysOfUnion<Extract<IsomerComponent, { type: T }>> & string,
): string => {
  const { minItems = 1, maxItems } =
    findField(getComponentSchema({ component }) as SchemaNode, field) ?? {}
  return maxItems === undefined
    ? `${minItems} or more`
    : `${minItems} to ${maxItems}`
}

export const getMaxLength = <T extends IsomerComponent["type"]>(
  component: T,
  field: KeysOfUnion<Extract<IsomerComponent, { type: T }>> & string,
): number =>
  findField(getComponentSchema({ component }) as SchemaNode, field)
    ?.maxLength ?? Infinity

export const getMaxSummaryLength = (layout: DocumentPageLayout): number => {
  const { properties = {} } = getLayoutPageSchema(layout) as SchemaNode
  const header =
    layout === "article"
      ? properties.articlePageHeader
      : properties.contentPageHeader
  return findField(header, "summary")?.maxLength ?? Infinity
}
