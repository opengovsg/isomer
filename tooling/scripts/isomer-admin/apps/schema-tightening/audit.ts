import fs from "fs"

import { withDbClient } from "../../utils/db"
import {
  applyFixes,
  compileBaselineValidator,
  compileValidators,
  csvLine,
  findManualIssues,
  forEachBlobRow,
  getArg,
  loadLocalSchema,
  studioUrl,
} from "./shared"

// Usage: pnpm exec tsx isomer-admin/apps/schema-tightening/audit.ts
//          [--from-file blobs.jsonl] [--out schema-audit.csv]
//          [--baseline-schema main-schema.json]
// Lists every draft and published blob the branch's schema rejects, whether
// the published schema already rejected it, and what would fix it.

const MAX_ERRORS_SHOWN = 3

const main = async () => {
  const fromFile = getArg("from-file")
  const outPath = getArg("out") ?? "schema-audit.csv"

  const { schema, allowedBlocks } = await loadLocalSchema()
  const validators = compileValidators(schema)
  const { validate } = validators
  const validateBaseline = await compileBaselineValidator(
    getArg("baseline-schema"),
  )

  const out = fs.createWriteStream(outPath)
  out.write(
    `${csvLine(["siteId", "resourceId", "resourceType", "kind", "blobId", "layout", "alreadyInvalid", "status", "detail", "url"])}\n`,
  )

  const counts: Record<string, number> = {}
  const count = (key: string) => {
    counts[key] = (counts[key] ?? 0) + 1
  }

  await forEachBlobRow(fromFile, (row) => {
    count("blobs")
    // As unknown: the validator's type guard would narrow the row to never.
    if (validate(row.content as unknown)) {
      return
    }

    const alreadyInvalid = validateBaseline
      ? !validateBaseline(row.content)
      : "unknown"
    const fixed = applyFixes(row.content, validators)
    const manualIssues = findManualIssues(
      { ...row, content: fixed.content },
      allowedBlocks,
    )

    let status: string
    let detail: string
    if (validate(fixed.content)) {
      status = "auto"
      detail = fixed.fixes.join("|")
    } else {
      status = "manual"
      const otherErrors = (validate.errors ?? [])
        .slice(0, MAX_ERRORS_SHOWN)
        .map((error) => `${error.instancePath} ${error.message}`)
      detail = [...manualIssues, ...otherErrors].join("; ")
    }

    count(`${status}${alreadyInvalid === true ? " (already invalid)" : ""}`)
    for (const issue of manualIssues) {
      count(`issue: ${issue.replace(/:.*/, "")}`)
    }
    for (const fix of fixed.fixes) {
      count(`fix: ${fix}`)
    }

    out.write(
      `${csvLine([row.siteId, row.resourceId, row.resourceType, row.kind, row.blobId, row.content.layout, alreadyInvalid, status, detail, studioUrl(row)])}\n`,
    )
  })

  // The notification banner sits in site settings, not a page. Its editor
  // holds paragraphs only, and the schema now says so.
  if (!fromFile) {
    await withDbClient(async (client) => {
      const { rows } = await client.query<{
        siteId: number
        content: { type?: string; content?: { type?: string }[] } | null
      }>(
        `SELECT id AS "siteId", config->'notification'->'content' AS content
         FROM "Site" WHERE config->'notification'->'content' IS NOT NULL`,
      )
      for (const { siteId, content } of rows) {
        const others = (
          content?.type === "prose" ? (content.content ?? []) : []
        )
          .map((node) => node.type ?? "?")
          .filter((type) => type !== "paragraph")
        if (others.length === 0) {
          continue
        }
        count("notification banners")
        out.write(
          `${csvLine([siteId, "", "Site", "notification", "", "", "", "manual", `banner holds ${[...new Set(others)].join("|")}`, `https://studio.isomer.gov.sg/sites/${siteId}/settings/notification`])}\n`,
        )
      }
    })
  }

  out.end()
  console.table(counts)
  console.log(`Rejected blobs written to ${outPath}`)
}

void main()
