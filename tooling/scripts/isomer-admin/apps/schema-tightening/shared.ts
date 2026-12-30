import Ajv2019 from "ajv/dist/2019"
import draft7MetaSchema from "ajv/dist/refs/json-schema-draft-07.json"
import fs from "fs"
import path from "path"
import readline from "readline"
import { isDeepStrictEqual } from "util"

import { withDbClient } from "../../utils/db"

// Throwaway tooling for the schema tightening stack (#4106 and its follow-ups).
// It validates against the schema built from this branch, so run
// `pnpm --filter @opengovsg/isomer-components build` first.

const COMPONENTS_DIST = path.join(
  __dirname,
  "../../../../../packages/components/dist/esm",
)
const PUBLISHED_SCHEMA_URL = "https://schema.isomer.gov.sg"
const PAGE_SIZE = 500

export type BlobKind = "draft" | "published"

export interface BlobRow {
  blobId: string
  resourceId: string
  siteId: number
  resourceType: string
  kind: BlobKind
  content: Page
}

// Blobs are loose JSON: only the fields these scripts read are typed.
export interface Page {
  layout?: string
  page?: Record<string, unknown>
  content?: { type?: string }[]
  [key: string]: unknown
}

type Section = { types: string[] }

export const loadLocalSchema = async () => {
  const { schema } = (await import(
    path.join(COMPONENTS_DIST, "schemas/main.js")
  )) as { schema: object }
  const blocks = (await import(
    path.join(COMPONENTS_DIST, "types/allowedBlocks.js")
  )) as Record<string, Section[] | string[]>

  const typesOf = (name: string) =>
    (blocks[name] as Section[]).flatMap((section) => section.types)
  const adminOnly = blocks.ADMIN_ONLY_BLOCKS as string[]

  const allowedBlocks: Record<string, Set<string>> = {
    article: new Set([...typesOf("ARTICLE_ALLOWED_BLOCKS"), ...adminOnly]),
    content: new Set([...typesOf("CONTENT_ALLOWED_BLOCKS"), ...adminOnly]),
    database: new Set([...typesOf("DATABASE_ALLOWED_BLOCKS"), ...adminOnly]),
    index: new Set([...typesOf("INDEX_ALLOWED_BLOCKS"), ...adminOnly]),
    homepage: new Set([...typesOf("HOMEPAGE_ALLOWED_BLOCKS"), ...adminOnly]),
  }

  return { schema, allowedBlocks }
}

// Studio's options, so results match what Studio accepts on save.
const AJV_OPTIONS = {
  allErrors: true,
  strict: false,
  logger: false,
  discriminator: true,
  unicodeRegExp: false,
} as const

export const compileValidators = (schema: object) => ({
  validate: new Ajv2019(AJV_OPTIONS).compile(schema),
  fillDefaults: new Ajv2019({ ...AJV_OPTIONS, useDefaults: true }).compile(
    schema,
  ),
})

// The schema to compare against, to tell new failures from old ones: a file
// (e.g. `schema` dumped from main) or else the published one.
export const compileBaselineValidator = async (file?: string) => {
  let baseline: object
  if (file) {
    baseline = JSON.parse(fs.readFileSync(file, "utf8")) as object
  } else {
    const response = await fetch(PUBLISHED_SCHEMA_URL)
    if (!response.ok) {
      console.warn(
        `${PUBLISHED_SCHEMA_URL} answered ${response.status}: alreadyInvalid will be unknown`,
      )
      return undefined
    }
    baseline = (await response.json()) as object
  }

  const ajv = new Ajv2019(AJV_OPTIONS)
  ajv.addMetaSchema(draft7MetaSchema)
  return ajv.compile(baseline)
}

// pg returns bigint ids as strings. Filtering on the bare id lets Postgres
// page through each branch with the Blob primary key.
const BLOB_ROWS_QUERY = `
  SELECT * FROM (
    SELECT r.id AS "resourceId", r."siteId", r.type AS "resourceType",
           'draft' AS kind, b.id AS "blobId", b.content
    FROM "Resource" r JOIN "Blob" b ON b.id = r."draftBlobId"
    UNION ALL
    SELECT r.id, r."siteId", r.type, 'published', b.id, b.content
    FROM "Resource" r
    JOIN "Version" v ON v.id = r."publishedVersionId"
    JOIN "Blob" b ON b.id = v."blobId"
  ) rows
  WHERE "blobId" > $1::bigint
  ORDER BY "blobId"
  LIMIT ${PAGE_SIZE}`

// One JSON object per line, as README.md shows how to dump, lets the scripts run
// without a database connection.
export const forEachBlobRow = async (
  fromFile: string | undefined,
  onRow: (row: BlobRow) => Promise<void> | void,
) => {
  if (fromFile) {
    const lines = readline.createInterface({
      input: fs.createReadStream(fromFile),
    })
    for await (const line of lines) {
      if (line.trim()) {
        await onRow(JSON.parse(line) as BlobRow)
      }
    }
    return
  }

  await withDbClient(async (client) => {
    let lastBlobId = "0"
    for (;;) {
      const { rows } = await client.query<BlobRow>(BLOB_ROWS_QUERY, [
        lastBlobId,
      ])
      if (rows.length === 0) {
        return
      }
      for (const row of rows) {
        await onRow(row)
      }
      lastBlobId = rows[rows.length - 1]!.blobId
    }
  })
}

const SORT_DIRECTIONS = ["asc", "desc"]

// The renderer sorts a collection without `sortOrder` by its legacy fields:
// title ascending or date descending unless a direction is set. Writing that
// as `sortOrder` first keeps the schema default ("date-desc") from changing it.
const getLegacySortOrder = (page: Record<string, unknown>) => {
  const sortBy = page.defaultSortBy === "title" ? "title" : "date"
  const direction =
    page.defaultSortDirection ?? (sortBy === "title" ? "asc" : "desc")
  if (typeof direction !== "string" || !SORT_DIRECTIONS.includes(direction)) {
    return undefined
  }
  return `${sortBy}-${direction}`
}

export type FixKind = "sortOrder" | "category" | "defaults"

export interface FixResult {
  content: Page
  fixes: FixKind[]
  // Set when the blob needs a person; it is then left as is.
  skipReason?: string
}

/** The lossless fixes for #4106. Never mutates `content`. */
export const applyP1Fixes = (
  content: Page,
  fillDefaults: (data: unknown) => unknown,
): FixResult => {
  const next = structuredClone(content)
  const fixes: FixKind[] = []

  if (next.layout === "collection" && next.page && !("sortOrder" in next.page)) {
    const sortOrder = getLegacySortOrder(next.page)
    if (!sortOrder) {
      return {
        content,
        fixes: [],
        skipReason: `unknown legacy sort direction ${JSON.stringify(next.page.defaultSortDirection)}`,
      }
    }
    next.page.sortOrder = sortOrder
    fixes.push("sortOrder")
  }

  // Nothing renders an article's category; Studio writes "" for links.
  if (next.layout === "article" && next.page && !("category" in next.page)) {
    next.page.category = ""
    fixes.push("category")
  }

  const beforeDefaults = structuredClone(next)
  fillDefaults(next)
  if (!isDeepStrictEqual(beforeDefaults, next)) {
    fixes.push("defaults")
  }

  return { content: fixes.length > 0 ? next : content, fixes }
}

/** Rules a person has to settle: the fix would change what the page shows. */
export const findManualIssues = (
  row: Pick<BlobRow, "resourceType" | "content">,
  allowedBlocks: Record<string, Set<string>>,
) => {
  const { layout, content: blocks = [] } = row.content
  const issues: string[] = []
  const types = blocks.map((block) => block.type ?? "?")

  const allowed = layout ? allowedBlocks[layout] : undefined
  if (allowed) {
    const offList = types.filter(
      (type, index) =>
        !allowed.has(type) &&
        !(layout === "homepage" && type === "hero" && index === 0),
    )
    if (offList.length > 0) {
      issues.push(`blocks not on ${layout}: ${[...new Set(offList)].join("|")}`)
    }
  }

  if (layout === "homepage" && types.indexOf("hero", 1) > 0) {
    issues.push("hero not first")
  }

  if (types.filter((type) => type === "childrenpages").length > 1) {
    issues.push("more than one childrenpages")
  }

  if (row.resourceType === "RootPage" && layout !== "homepage") {
    issues.push(`root page with ${layout} layout`)
  }

  return issues
}

export const studioUrl = (row: Pick<BlobRow, "siteId" | "resourceId">) =>
  `https://studio.isomer.gov.sg/sites/${row.siteId}/pages/${row.resourceId}`

export const csvLine = (values: unknown[]) =>
  values.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")

export const getArg = (name: string) => {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? undefined : process.argv[index + 1]
}
