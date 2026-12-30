import type {
  ArticlePagePageProps,
  ComponentsWithProse,
  IsomerSchema,
} from "@opengovsg/isomer-components"
import type { JSONContent } from "@tiptap/react"
import type { AnySchema, ValidateFunction } from "ajv"
import type { CollectionTags } from "~/features/editing-experience/hooks/useCollectionTags/types"
import {
  ArticlePageSchema,
  CollectionPageSchema,
  ContentPageSchema,
  DatabasePageSchema,
  HomePageSchema,
  IndexPageSchema,
  isDateFilter,
  isSupportedDateString,
  isTextFilter,
  LinkRefSchema,
  schema,
} from "@opengovsg/isomer-components"
import { createNodeFromContent, getSchema } from "@tiptap/react"
import Ajv from "ajv"
import { isEqual } from "lodash-es"
import { PLACEHOLDER_IMAGE_FILENAME } from "~/features/editing-experience/components/constants"
import {
  createDefaultDateFilter,
  createDefaultTagCategory,
} from "~/features/editing-experience/components/form-builder/renderers/controls/constants"
import { isManagedSiteAsset } from "~/features/editing-experience/components/form-builder/renderers/controls/isManagedSiteAsset"
import {
  HEADING_LEVELS,
  TEXT_EDITOR_EXTRA_EXTENSIONS,
} from "~/features/editing-experience/hooks/useTextEditor/constants"
import {
  EDITOR_EXTENSIONS_BY_FORMAT,
  withBaseExtensions,
} from "~/features/editing-experience/hooks/useTextEditor/editorExtensions"
import { normalizeProseContentForEditor } from "~/features/editing-experience/utils/normalizeProseContentForEditor"
import { validateRequiredDateFilters } from "~/features/editing-experience/utils/validateRequiredDateFilters"
import { validateRequiredTags } from "~/features/editing-experience/utils/validateRequiredTags"

// Rules Studio's editor enforces only through its form controls and text
// editors, which agents bypass. Fields are found by the formats the shared
// schema already tags them with, so the schema itself is unchanged.

type JsonNode = Record<string, unknown>

const isNode = (value: unknown): value is JsonNode =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const isProseFormat = (format: string): format is ComponentsWithProse =>
  format in EDITOR_EXTENSIONS_BY_FORMAT

const COLLECTION_FORMAT = "collection-dropdown"
// Card links, prefilled from the linked page.
const PREFILL_LINK_FORMAT = "prefill-link"
// A collection link's target; its editor offers no email links.
const REF_FORMAT = "ref"

const CHECKED_FORMATS = new Set([
  "hidden",
  "image",
  "link",
  PREFILL_LINK_FORMAT,
  REF_FORMAT,
  COLLECTION_FORMAT,
  "date",
  "uuid",
  "uri",
  "dgs-dataset-id",
  ...Object.keys(EDITOR_EXTENSIONS_BY_FORMAT),
])

// Only picks which branch of a union some data is in. No defaults, so
// checking never changes the agent's content; the pattern settings match
// ~/utils/ajv.
const branchPicker = new Ajv({
  strict: false,
  logger: false,
  discriminator: true,
  unicodeRegExp: false,
})
// Shared definitions sit under `components`, which Ajv does not search for
// `$id`s, so each is registered for `$ref`s to resolve. All are added before
// any is compiled, since they refer to each other.
const definitions = new Map<string, AnySchema>()
const findDefinitions = (node: unknown) => {
  if (Array.isArray(node)) {
    node.forEach(findDefinitions)
    return
  }
  if (!isNode(node)) {
    return
  }
  if (typeof node.$id === "string" && !definitions.has(node.$id)) {
    definitions.set(node.$id, node)
  }
  Object.values(node).forEach(findDefinitions)
}
findDefinitions(schema)
for (const [id, definition] of definitions) {
  // Adding a definition also registers the ones nested inside it.
  if (!branchPicker.schemas[id] && !branchPicker.refs[id]) {
    branchPicker.addSchema(definition)
  }
}

const compiledBranches = new WeakMap<object, ValidateFunction>()
const isInBranch = (branch: unknown, data: unknown) => {
  if (!isNode(branch)) {
    return false
  }
  let validate = compiledBranches.get(branch)
  if (!validate) {
    validate =
      typeof branch.$id === "string"
        ? branchPicker.getSchema(branch.$id)
        : branchPicker.compile(branch as AnySchema)
    if (!validate) {
      return false
    }
    compiledBranches.set(branch, validate)
  }
  return validate(data)
}

interface CheckedField {
  format: string
  // JSON pointer, so an agent can find the field
  path: string
  value: unknown
  schemaDefault: unknown
  parent: unknown
}

// Walks the data alongside the schema, taking only the union branch the data
// is in, and collects every field with a checked format.
const collectCheckedFields = (
  node: unknown,
  data: unknown,
  path: string,
  parent: unknown,
  fields: CheckedField[],
  isUnionBranch = false,
) => {
  if (!isNode(node) || data === undefined) {
    return
  }
  if (typeof node.$ref === "string") {
    collectCheckedFields(
      branchPicker.getSchema(node.$ref)?.schema,
      data,
      path,
      parent,
      fields,
      isUnionBranch,
    )
    return
  }
  if (
    node.format === "hidden" &&
    !isUnionBranch &&
    isNode(node.properties) &&
    isNode(data)
  ) {
    // A hidden union branch hides that choice (such as a beta hero style), so
    // the whole value counts. A hidden object anywhere else hides only the
    // fields it declares, not the object it may be intersected with.
    for (const [key, property] of Object.entries(node.properties)) {
      if (data[key] !== undefined) {
        fields.push({
          format: "hidden",
          path: `${path}/${key}`,
          value: data[key],
          schemaDefault: isNode(property) ? property.default : undefined,
          parent: data,
        })
      }
    }
  } else if (
    typeof node.format === "string" &&
    CHECKED_FORMATS.has(node.format)
  ) {
    fields.push({
      format: node.format,
      path,
      value: data,
      schemaDefault: node.default,
      parent,
    })
  }
  for (const union of [node.anyOf, node.oneOf]) {
    if (Array.isArray(union)) {
      const branch: unknown = (union as unknown[]).find((candidate) =>
        isInBranch(candidate, data),
      )
      collectCheckedFields(branch, data, path, parent, fields, true)
    }
  }
  if (Array.isArray(node.allOf)) {
    for (const part of node.allOf) {
      collectCheckedFields(part, data, path, parent, fields)
    }
  }
  if (isNode(node.properties) && isNode(data)) {
    for (const [key, value] of Object.entries(data)) {
      collectCheckedFields(
        node.properties[key],
        value,
        `${path}/${key}`,
        data,
        fields,
      )
    }
  }
  if (Array.isArray(data) && node.items !== undefined) {
    // A list of `items` covers the first entries (the homepage's hero);
    // `additionalItems` covers the rest.
    const { items, additionalItems } = node
    data.forEach((item, index) =>
      collectCheckedFields(
        Array.isArray(items) ? (items[index] ?? additionalItems) : items,
        item,
        `${path}/${index}`,
        data,
        fields,
      ),
    )
  }
}

// The page schema merges every layout, so `page` there is a union that a
// permissive layout's branch can claim. Each page is walked with its own
// layout's schema instead.
const PAGE_SCHEMAS_BY_LAYOUT = new Map<unknown, JsonNode>(
  [
    ArticlePageSchema,
    CollectionPageSchema,
    ContentPageSchema,
    DatabasePageSchema,
    HomePageSchema,
    IndexPageSchema,
    LinkRefSchema,
  ].map((pageSchema) => [pageSchema.properties.layout.const, pageSchema]),
)

const getCheckedFields = (page: IsomerSchema) => {
  const fields: CheckedField[] = []
  const layoutSchema = PAGE_SCHEMAS_BY_LAYOUT.get(page.layout)
  const layoutKeys = new Set(Object.keys(layoutSchema?.properties ?? {}))
  collectCheckedFields(layoutSchema, page, "", undefined, fields)
  // Fields outside the layouts, such as version. The page schema intersects a
  // shared part with the layouts, so it has no properties of its own.
  const shared = (schema.allOf as JsonNode[] | undefined)?.[0]?.properties as
    | JsonNode
    | undefined
  for (const [key, value] of Object.entries(page)) {
    if (!layoutKeys.has(key)) {
      collectCheckedFields(shared?.[key], value, `/${key}`, page, fields)
    }
  }
  return fields
}

const isSiteResourceLink = (href: string, siteId: number) =>
  /^\[resource:(\d+):\d+\]$/.exec(href)?.[1] === String(siteId)

// What the link editor can produce: a page on this site, an uploaded file, or
// an https or mailto address.
const isAllowedLink = (href: string, siteId: number) =>
  href === "" ||
  isSiteResourceLink(href, siteId) ||
  isManagedSiteAsset(href, siteId) ||
  href.startsWith("https://") ||
  href.startsWith("mailto:")

const linkProblem = (href: string, siteId: number) =>
  `link "${href}" must be a page on this site ("[resource:${siteId}:<pageId>]"), an uploaded file path, or an https: or mailto: address`

// Uploads give "/<siteId>/<uuid>/<file>"; the editor inserts the placeholder
// until one is chosen.
const isAllowedImage = (src: string, siteId: number) =>
  src === "" ||
  src === `/${PLACEHOLDER_IMAGE_FILENAME}` ||
  isManagedSiteAsset(src, siteId)

// A prose block opens in the full text editor, which has tables
// (TipTapProseComponent); the format map follows JsonFormsProseControl.
const editorSchemas = new Map(
  Object.entries({
    ...EDITOR_EXTENSIONS_BY_FORMAT,
    prose: TEXT_EDITOR_EXTRA_EXTENSIONS,
  }).map(([format, extensions]) => [
    format,
    getSchema(withBaseExtensions(extensions)),
  ]),
)

const findNodes = (node: unknown, matches: (node: JsonNode) => boolean) => {
  const found: JsonNode[] = []
  const visit = (current: unknown) => {
    if (Array.isArray(current)) {
      current.forEach(visit)
      return
    }
    if (!isNode(current)) {
      return
    }
    if (matches(current)) {
      found.push(current)
    }
    Object.values(current).forEach(visit)
  }
  visit(node)
  return found
}

// The editor resets content it cannot load (useBaseEditor's content check),
// so an officer opening the block would lose it.
const findProseProblem = (
  format: ComponentsWithProse,
  value: unknown,
  siteId: number,
) => {
  const editorSchema = editorSchemas.get(format)
  try {
    if (editorSchema) {
      createNodeFromContent(
        normalizeProseContentForEditor(value) as JSONContent,
        editorSchema,
        { errorOnInvalidContent: true },
      )
    }
  } catch {
    return `uses formatting Studio's ${format} editor cannot open; use only what get_component_schema describes for this block`
  }

  // The content check does not look at attribute values.
  const level = findNodes(value, (node) => node.type === "heading")
    .map((heading) => (heading.attrs as JsonNode | undefined)?.level)
    .find((headingLevel) => !HEADING_LEVELS.includes(headingLevel as never))
  if (level !== undefined) {
    return `heading level ${JSON.stringify(level)} is not offered by Studio's editor; use levels ${HEADING_LEVELS.join(" to ")}`
  }

  const href = findNodes(value, (node) => node.type === "link")
    .map((mark) => (mark.attrs as JsonNode | undefined)?.href)
    .find((link) => typeof link === "string" && !isAllowedLink(link, siteId))
  if (typeof href === "string") {
    return linkProblem(href, siteId)
  }

  return undefined
}

const TAG_CATEGORY_FIELD = /^\/page\/tagCategories\/\d+\/([^/]+)$/

// Studio's editor sets these hidden fields when an admin adds a filter.
const isNewFilterValue = (value: unknown, parent: unknown, path: string) => {
  const key = TAG_CATEGORY_FIELD.exec(path)?.[1]
  if (!key || !isNode(parent)) {
    return false
  }
  const created: JsonNode =
    parent.type === "date"
      ? createDefaultDateFilter()
      : createDefaultTagCategory()
  return isEqual(value, created[key])
}

const findFieldProblem = (
  { format, value, schemaDefault, parent, path }: CheckedField,
  siteId: number,
) => {
  switch (format) {
    case "hidden":
      // The editor sets this when an officer removes the block
      // (ComplexEditorStateDrawer), so agents hide it the same way.
      if (
        isNode(parent) &&
        parent.type === "childrenpages" &&
        path.endsWith("/isHidden")
      ) {
        return undefined
      }
      return isEqual(value, schemaDefault) ||
        isNewFilterValue(value, parent, path)
        ? undefined
        : "Studio's editor does not let officers set this; leave it out or keep its saved value"
    case "image":
      return typeof value !== "string" || isAllowedImage(value, siteId)
        ? undefined
        : `image "${value}" must be a path from create_asset_upload ("/${siteId}/<uuid>/<file>")`
    case "link":
    case PREFILL_LINK_FORMAT:
      return typeof value !== "string" || isAllowedLink(value, siteId)
        ? undefined
        : linkProblem(value, siteId)
    case REF_FORMAT:
      return typeof value !== "string" ||
        (isAllowedLink(value, siteId) && !value.startsWith("mailto:"))
        ? undefined
        : `link "${value}" must be a page on this site ("[resource:${siteId}:<pageId>]"), an uploaded file path, or an https: address`
    // A collection on another site never renders on this one.
    case COLLECTION_FORMAT:
      return typeof value === "string" && isSiteResourceLink(value, siteId)
        ? undefined
        : `must be a collection on this site ("[resource:${siteId}:<collectionId>]")`
    case "date":
      return typeof value !== "string" || isSupportedDateString(value)
        ? undefined
        : `"${value}" is not a date Studio can read; use dd/MM/yyyy`
    case "uuid":
      return typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          value,
        )
        ? undefined
        : "must be a UUID"
    case "uri":
      return typeof value === "string" && URL.canParse(value)
        ? undefined
        : "must be a full URL"
    case "dgs-dataset-id":
      return "change a database page's dataset in Studio, which checks the dataset exists and fits"
    default:
      return isProseFormat(format)
        ? findProseProblem(format, value, siteId)
        : undefined
  }
}

const keyOf = ({ format, value }: CheckedField) =>
  `${format}:${JSON.stringify(value)}`

/**
 * The first field in `page` that breaks a rule the editor enforces. Values
 * already in the saved draft pass, as the editor keeps what is there: each
 * saved use excuses one use, wherever it moves, but not extra copies.
 */
export const findContentGuardrailViolation = (
  page: IsomerSchema,
  saved: IsomerSchema | undefined,
  siteId: number,
): string | undefined => {
  const savedUses = new Map<string, number>()
  for (const key of saved ? getCheckedFields(saved).map(keyOf) : []) {
    savedUses.set(key, (savedUses.get(key) ?? 0) + 1)
  }
  for (const field of getCheckedFields(page)) {
    const uses = savedUses.get(keyOf(field)) ?? 0
    if (uses > 0) {
      savedUses.set(keyOf(field), uses - 1)
      continue
    }
    const problem = findFieldProblem(field, siteId)
    if (problem !== undefined) {
      return `${field.path || "/"}: ${problem}`
    }
  }
  return undefined
}

const getTagCategories = (page: IsomerSchema | undefined) =>
  (page?.page as { tagCategories?: unknown } | undefined)?.tagCategories

// Collection filters are admin-only in the editor (canManageCollectionFilters).
export const haveCollectionFiltersChanged = (
  page: IsomerSchema,
  saved: IsomerSchema | undefined,
) => !isEqual(getTagCategories(page), getTagCategories(saved))

type ArticleTags = Pick<ArticlePagePageProps, "tagged" | "dateTagged">

const getItemTags = (page: IsomerSchema | undefined) =>
  (page?.page as ArticleTags | undefined) ?? {}

/**
 * Tags a collection item's collection does not offer, or required filters left
 * untagged. Tags already saved pass, as in the editor; required filters are
 * checked only when the tags change, as the editor's metadata drawer does.
 */
export const findCollectionItemTagViolation = (
  page: IsomerSchema,
  saved: IsomerSchema | undefined,
  filters: CollectionTags,
): string | undefined => {
  const { tagged = [], dateTagged = [] } = getItemTags(page)
  const { tagged: savedTagged = [], dateTagged: savedDateTagged = [] } =
    getItemTags(saved)

  const options = new Set(
    filters
      .filter(isTextFilter)
      .flatMap(({ options }) => options.map(({ id }) => id)),
  )
  const unknownTag = tagged.find(
    (id) => !options.has(id) && !savedTagged.includes(id),
  )
  if (unknownTag) {
    return `/page/tagged: "${unknownTag}" is not an option of this item's collection filters; use an option id from get_page's collectionFilters`
  }

  const dateFilters = new Set(filters.filter(isDateFilter).map(({ id }) => id))
  const unknownDate = dateTagged.find(
    ({ id }) =>
      !dateFilters.has(id) && !savedDateTagged.some((entry) => entry.id === id),
  )
  if (unknownDate) {
    return `/page/dateTagged: "${unknownDate.id}" is not a date filter of this item's collection; use a date filter id from get_page's collectionFilters`
  }

  if (isEqual(tagged, savedTagged) && isEqual(dateTagged, savedDateTagged)) {
    return undefined
  }
  const missing = [
    ...validateRequiredTags(filters, tagged).unfilledRequiredCategories,
    ...validateRequiredDateFilters(filters, dateTagged)
      .unfilledRequiredDateFilters,
  ].map(({ label }) => label)
  return missing.length > 0
    ? `/page: tag the collection's required filters: ${missing.join(", ")}`
    : undefined
}
