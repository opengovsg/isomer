import fs from "fs"
import readline from "readline"

import type { Page } from "./shared"
import { withDbClient } from "../../utils/db"
import {
  applyFixes,
  compileValidators,
  forEachBlobRow,
  getArg,
  loadLocalSchema,
  studioUrl,
} from "./shared"

// Usage: pnpm exec tsx isomer-admin/apps/schema-tightening/fix.ts
//          [--from-file blobs.jsonl]       writes a plan, changes nothing
//        pnpm exec tsx isomer-admin/apps/schema-tightening/fix.ts
//          --apply fix-plan-<time>.jsonl
// Plans the stack's lossless fixes for every draft and published blob:
// - #4106: an empty article `category`, and the schema's defaults;
// - P2: heading levels above 5 become 5, headings lose formatting other than
//   links, code marks go, and `http:` or `//` links become `https:`;
// - P3: images given as full asset CDN URLs become their upload paths.
// The plan keeps each blob's original content, so it is also the backup.
// Rerunning is safe: a fixed blob needs no further change.

const BATCH_SIZE = 200

interface PlannedChange {
  blobId: string
  url: string
  fixes: string[]
  validAfter: boolean
  before: Page
  after: Page
}

const plan = async (fromFile: string | undefined) => {
  const { schema } = await loadLocalSchema()
  const validators = compileValidators(schema)

  const planPath = `fix-plan-${new Date().toISOString().replaceAll(":", "-")}.jsonl`
  const out = fs.createWriteStream(planPath)
  const counts: Record<string, number> = {}

  await forEachBlobRow(fromFile, (row) => {
    const result = applyFixes(row.content, validators)
    if (result.fixes.length === 0) {
      return
    }

    const change: PlannedChange = {
      blobId: row.blobId,
      url: studioUrl(row),
      fixes: result.fixes,
      validAfter: validators.validate(result.content),
      before: row.content,
      after: result.content,
    }
    out.write(`${JSON.stringify(change)}\n`)
    counts.changed = (counts.changed ?? 0) + 1
    for (const fix of result.fixes) {
      counts[fix] = (counts[fix] ?? 0) + 1
    }
  })

  out.end()
  console.table(counts)
  console.log(`Plan written to ${planPath}; apply it with --apply ${planPath}`)
}

const apply = async (planPath: string) => {
  const lines = readline.createInterface({
    input: fs.createReadStream(planPath),
  })

  let updated = 0
  const conflicts: string[] = []
  await withDbClient(async (client) => {
    const write = async (batch: PlannedChange[]) => {
      await client.query("BEGIN")
      try {
        // Skip the Blob.updatedAt trigger: Studio shows that time as when the
        // page was last edited, and this migration is not an edit.
        await client.query("SET LOCAL session_replication_role = replica")
        for (const change of batch) {
          // Only if nobody saved the blob since the plan was made, and it is
          // still a page's draft or published version: a version published
          // over since is history, and stays as it was.
          const result = await client.query(
            `UPDATE "Blob" SET content = $2::jsonb
             WHERE id = $1::bigint AND content = $3::jsonb
               AND (
                 EXISTS (SELECT 1 FROM "Resource" WHERE "draftBlobId" = $1::bigint)
                 OR EXISTS (
                   SELECT 1 FROM "Resource" r
                   JOIN "Version" v ON v.id = r."publishedVersionId"
                   WHERE v."blobId" = $1::bigint
                 )
               )`,
            [
              change.blobId,
              JSON.stringify(change.after),
              JSON.stringify(change.before),
            ],
          )
          if (result.rowCount === 1) {
            updated++
          } else {
            conflicts.push(change.url)
          }
        }
        await client.query("COMMIT")
      } catch (error) {
        await client.query("ROLLBACK")
        throw error
      }
    }

    let batch: PlannedChange[] = []
    for await (const line of lines) {
      if (!line.trim()) {
        continue
      }
      batch.push(JSON.parse(line) as PlannedChange)
      if (batch.length === BATCH_SIZE) {
        await write(batch)
        batch = []
      }
    }
    if (batch.length > 0) {
      await write(batch)
    }
  })

  console.log(`Updated ${updated} blobs`)
  if (conflicts.length > 0) {
    console.log(
      `Saved or published over since the plan was made, so left alone (plan again to retry):\n${conflicts.join("\n")}`,
    )
  }
}

const main = async () => {
  const planPath = getArg("apply")
  if (planPath) {
    await apply(planPath)
    return
  }
  await plan(getArg("from-file"))
}

void main()
