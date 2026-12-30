import type { ErrorObject } from "ajv"
import {
  IMAGE_ACCEPTED_MIME_TYPE_MAPPING,
  IMAGE_SRC_PATTERN,
  schema,
} from "@opengovsg/isomer-components"
import Ajv2019 from "ajv/dist/2019"
import { createHash } from "crypto"
import fs from "fs"
import path from "path"
import readline from "readline"
import {
  getFileKey,
  getPresignedPutUrl,
  markSvgUploaded,
  PRIVATE_ASSET_TAG,
  putFileDirect,
  registerAssetUpload,
  sanitizeSvg,
} from "~/server/modules/asset/asset.service"
import { db, sql } from "~/server/modules/database"

// Throwaway script for the image rule of the schema tightening stack: never
// merged. Run from apps/studio as prisma/scripts/README.md describes.
//
// 1. find: lists every image the schema refuses, in each site's draft and
//    published pages and its logo and favicon, and looks for the original:
//    a direct download for images hosted elsewhere, the latest Wayback
//    Machine snapshot, then the site's old repo under isomerpages.
//      GITHUB_TOKEN=$(gh auth token) pnpm exec tsx \
//        prisma/scripts/schema-tightening/migrate-images.ts find \
//        --site-repos site-repos.csv [--sites 12,34] [--cache image-cache]
// 2. apply: uploads each image found as a Studio upload, points every use at
//    it, and uses the placeholder for the rest. Pass --registry where
//    is-asset-registry-enabled is on, so the uploads are registered too.
//      pnpm exec tsx prisma/scripts/schema-tightening/migrate-images.ts apply \
//        --plan image-plan-<time>.jsonl --user-id <your Studio user id>
//        [--registry]
// apply keeps every original blob and config in image-backup-<time>.jsonl and
// records uploads in <plan>.uploads.jsonl, so a rerun reuses them.

const PLACEHOLDER = "/placeholder_no_image.png"
const SITE_IMAGE_KEYS = ["logoUrl", "favicon"] as const
const ICON_MIME_TYPE = "image/x-icon"
const ORG = "isomerpages"
// The Internet Archive answers 429 when pressed: space requests out, and wait
// as told before retrying.
const ARCHIVE_SPACING_MS = 4_000
const ARCHIVE_RETRY_WAIT_MS = 120_000
const ARCHIVE_MAX_TRIES = 5
const WAYBACK_CAPTURES_TRIED = 5
const RETRYABLE_STATUSES = [429, 503]
const REPO_COMMITS_PER_PAGE = 100

const isImageSrc = new RegExp(IMAGE_SRC_PATTERN)

// Studio gave new sites and homepages these, which now sit at the root of
// every site's asset CDN.
const OLD_DEFAULT_IMAGES: Record<string, string> = {
  "https://www.isomer.gov.sg/images/isomer-logo.svg": "/isomer-logo.svg",
  "https://ohno.isomer.gov.sg/images/hero-banner.png": "/hero-banner.png",
  "https://placehold.co/600x400": PLACEHOLDER,
}

const getDefaultReplacement = (src: string): string | undefined =>
  OLD_DEFAULT_IMAGES[src]
// The script's own secret, not one of Studio's: read it here and only here.
// oxlint-disable-next-line node/no-process-env
const GITHUB_TOKEN = process.env.GITHUB_TOKEN
const ACCEPTED_TYPES = new Map(
  [
    ...Object.entries(IMAGE_ACCEPTED_MIME_TYPE_MAPPING),
    [".ico", ICON_MIME_TYPE],
  ].map(([extension, type]) => [type, extension]),
)

// error: a lookup went unanswered; apply leaves the image for another find.
// default: one of Studio's old default images, which has a built-in copy.
type Source = "direct" | "wayback" | "repo" | "default" | "none" | "error"

interface PlanLine {
  siteId: number
  src: string
  source: Source
  sourceUrl?: string
  error?: string
  file?: string
  // The file as reviewed: apply refuses one that has changed since.
  sha256?: string
  // Where the image is used, for the asset registry's link.
  resourceId?: string
  isSiteConfig: boolean
  // Used in a published page or the site config, so already public.
  isLive: boolean
}

const getArg = (name: string) => {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? undefined : process.argv[index + 1]
}

// verbose: errors carry the schema that failed, to find image fields.
const validate = new Ajv2019({
  allErrors: true,
  strict: false,
  logger: false,
  discriminator: true,
  unicodeRegExp: false,
  verbose: true,
}).compile(schema)

const isImageError = (error: ErrorObject) =>
  error.keyword === "pattern" &&
  (error.parentSchema as { format?: string } | undefined)?.format === "image"

// The rejected image values in a page, by JSON pointer.
const findBadImages = (content: unknown) => {
  validate(content)
  return new Map(
    (validate.errors ?? [])
      .filter(isImageError)
      .map((error) => [error.instancePath, error.data as string]),
  )
}

const setAtPointer = (root: unknown, pointer: string, value: string) => {
  const keys = pointer.split("/").slice(1)
  const parent = keys
    .slice(0, -1)
    .reduce<unknown>(
      (node, key) => (node as Record<string, unknown>)[key],
      root,
    )
  ;(parent as Record<string, unknown>)[keys.at(-1) ?? ""] = value
}

const loadSiteRepos = (file: string) => {
  const [header = "", ...lines] = fs
    .readFileSync(file, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
  const parse = (line: string) =>
    line.split('","').map((value) => value.replace(/^"|"$/g, ""))
  const columns = parse(header)
  return new Map(
    lines.map((line) => {
      const row = Object.fromEntries(
        parse(line).map((value, index) => [columns[index] ?? "", value]),
      ) as Record<string, string | undefined>
      return [Number(row.siteId), row] as const
    }),
  )
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

let nextArchiveRequestAt = 0
const fetchArchive = async (url: string) => {
  for (let tries = 1; ; tries++) {
    await sleep(Math.max(0, nextArchiveRequestAt - Date.now()))
    nextArchiveRequestAt = Date.now() + ARCHIVE_SPACING_MS
    const response = await fetch(url)
    if (
      !RETRYABLE_STATUSES.includes(response.status) ||
      tries === ARCHIVE_MAX_TRIES
    ) {
      return response
    }
    const retryAfterSeconds = Number(response.headers.get("retry-after"))
    await sleep(
      retryAfterSeconds > 0 ? retryAfterSeconds * 1000 : ARCHIVE_RETRY_WAIT_MS,
    )
  }
}

// A lookup that could not tell whether the image exists, such as a rate limit
// or a server error. It must never end as the placeholder.
class LookupFailure extends Error {}

const MISSING_STATUSES = [404, 410]

// The image at `url`, or undefined if the answer shows it is not there.
// A dead host counts as missing for a direct download, but not for the
// archive or GitHub, which are always up.
const download = async (
  url: string,
  {
    get = fetch,
    isUnreachableMissing = false,
  }: {
    get?: (url: string) => Promise<Response>
    isUnreachableMissing?: boolean
  } = {},
) => {
  let response: Response
  try {
    response = await get(url)
  } catch (error) {
    if (isUnreachableMissing) {
      return undefined
    }
    throw new LookupFailure(`${url} could not be reached: ${String(error)}`)
  }
  if (MISSING_STATUSES.includes(response.status)) {
    return undefined
  }
  if (!response.ok) {
    throw new LookupFailure(`${url} answered ${response.status}`)
  }
  const type = response.headers.get("content-type")?.split(";")[0]?.trim()
  if (!type || !ACCEPTED_TYPES.has(type)) {
    return undefined
  }
  return { body: Buffer.from(await response.arrayBuffer()), type }
}

// Tries each candidate in turn: the first found wins. If none is found and
// any failed, the lookup failed rather than missed.
const firstFound = async <T, R>(
  candidates: T[],
  lookUp: (candidate: T) => Promise<R | undefined>,
) => {
  const failures: string[] = []
  for (const candidate of candidates) {
    try {
      const found = await lookUp(candidate)
      if (found) {
        return found
      }
    } catch (error) {
      if (!(error instanceof LookupFailure)) {
        throw error
      }
      failures.push(error.message)
    }
  }
  if (failures.length > 0) {
    throw new LookupFailure(failures.join("; "))
  }
  return undefined
}

// The newest capture of `url` that downloads as an image. Captures are not
// filtered by their recorded type, which is sometimes generic for images.
const fromWayback = async (url: string) => {
  const query = new URLSearchParams({
    url,
    output: "json",
    fl: "timestamp,original",
    filter: "statuscode:200",
    limit: String(-WAYBACK_CAPTURES_TRIED),
  })
  const response = await fetchArchive(
    `https://web.archive.org/cdx/search/cdx?${query}`,
  )
  if (!response.ok) {
    throw new LookupFailure(
      `Wayback lookup for ${url} answered ${response.status}`,
    )
  }
  const [, ...captures] = (await response.json()) as string[][]
  return firstFound(captures.reverse(), async ([timestamp, original]) => {
    // id_ serves the archived bytes as they were, without the Wayback banner.
    const sourceUrl = `https://web.archive.org/web/${timestamp}id_/${original}`
    const file = await download(sourceUrl, { get: fetchArchive })
    return file && { ...file, sourceUrl }
  })
}

const github = (url: string, accept = "application/vnd.github+json") =>
  fetch(url, {
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: accept,
    },
  })

// The newest version of `filePath` in the repo's history, even if deleted.
const fromRepo = async (repo: string, filePath: string) => {
  const extension = path.extname(filePath).toLowerCase()
  const type =
    extension === ".ico"
      ? ICON_MIME_TYPE
      : IMAGE_ACCEPTED_MIME_TYPE_MAPPING[extension]
  if (!type) {
    return undefined
  }

  const api = `https://api.github.com/repos/${ORG}/${repo}`
  const commits = await github(
    `${api}/commits?path=${encodeURIComponent(filePath)}&per_page=${REPO_COMMITS_PER_PAGE}`,
  )
  if (MISSING_STATUSES.includes(commits.status)) {
    return undefined
  }
  if (!commits.ok) {
    throw new LookupFailure(
      `GitHub commits of ${repo} answered ${commits.status}`,
    )
  }
  for (const { sha } of (await commits.json()) as { sha: string }[]) {
    const response = await github(
      `${api}/contents/${filePath.split("/").map(encodeURIComponent).join("/")}?ref=${sha}`,
      "application/vnd.github.raw+json",
    )
    if (MISSING_STATUSES.includes(response.status)) {
      // The commit that deleted it: try the one before.
      continue
    }
    if (!response.ok) {
      throw new LookupFailure(
        `GitHub ${filePath} at ${sha} answered ${response.status}`,
      )
    }
    return {
      body: Buffer.from(await response.arrayBuffer()),
      type,
      sourceUrl: `https://github.com/${ORG}/${repo}/blob/${sha}/${filePath}`,
    }
  }
  return undefined
}

type Lookup = () => Promise<
  | {
      body: Buffer
      type: string
      sourceUrl: string
      source: "direct" | "wayback" | "repo"
    }
  | undefined
>

/**
 * The image's original: undefined only if every source answered that it is
 * not there. Throws LookupFailure if some source could not answer.
 */
const findOriginal = async (
  src: string,
  domains: string[],
  repo: string | undefined,
) => {
  const absolute = src.startsWith("//") ? `https:${src}` : src
  const lookups: Lookup[] = []
  if (/^https?:\/\//.test(absolute)) {
    lookups.push(async () => {
      const direct = await download(absolute, { isUnreachableMissing: true })
      return direct && { ...direct, source: "direct", sourceUrl: absolute }
    })
    lookups.push(async () => {
      const archived = await fromWayback(absolute)
      return archived && { ...archived, source: "wayback" }
    })
  } else if (src.startsWith("/")) {
    for (const domain of domains) {
      lookups.push(async () => {
        const archived = await fromWayback(`${domain}${src}`)
        return archived && { ...archived, source: "wayback" }
      })
    }
    if (repo) {
      const filePath = decodeURIComponent(
        src.replace(/^\//, "").replace(/[?#].*$/, ""),
      )
      lookups.push(async () => {
        const versioned = await fromRepo(repo, filePath)
        return versioned && { ...versioned, source: "repo" }
      })
    }
  }
  return firstFound(lookups, (lookup) => lookup())
}

const sha256 = (body: Buffer) => createHash("sha256").update(body).digest("hex")

// The file as reviewed, or undefined if a later find has replaced it.
const readReviewedFile = (line: Pick<PlanLine, "file" | "sha256">) => {
  if (!line.file) {
    return undefined
  }
  const body = fs.readFileSync(line.file)
  return sha256(body) === line.sha256 ? body : undefined
}

const getHost = (url: unknown) => {
  try {
    return typeof url === "string" ? new URL(url).hostname : undefined
  } catch {
    return undefined
  }
}

const find = async () => {
  const siteReposPath = getArg("site-repos")
  if (!siteReposPath || !GITHUB_TOKEN) {
    throw new Error("Pass --site-repos and set GITHUB_TOKEN")
  }
  const siteRepos = loadSiteRepos(siteReposPath)
  const onlySites = getArg("sites")?.split(",").map(Number)
  const cache = getArg("cache") ?? "image-cache"
  const planPath = `image-plan-${new Date().toISOString().replaceAll(":", "-")}.jsonl`
  const out = fs.createWriteStream(planPath)
  const counts: Record<string, number> = {}

  let sites = await db.selectFrom("Site").select(["id", "config"]).execute()
  if (onlySites) {
    sites = sites.filter((site) => onlySites.includes(site.id))
  }

  for (const site of sites) {
    // Each image once per site: where it is first used, and whether any use
    // is already public.
    const images = new Map<
      string,
      Pick<PlanLine, "resourceId" | "isSiteConfig" | "isLive">
    >()
    const config = site.config as Record<string, unknown>
    for (const key of SITE_IMAGE_KEYS) {
      const value = config[key]
      if (typeof value === "string" && !isImageSrc.test(value)) {
        images.set(value, { isSiteConfig: true, isLive: true })
      }
    }

    const blobs = await sql<{
      resourceId: string
      isPublished: boolean
      content: unknown
    }>`
      SELECT r.id::text AS "resourceId", false AS "isPublished", b.content
      FROM "Resource" r JOIN "Blob" b ON b.id = r."draftBlobId"
      WHERE r."siteId" = ${site.id}
      UNION ALL
      SELECT r.id::text, true, b.content
      FROM "Resource" r
      JOIN "Version" v ON v.id = r."publishedVersionId"
      JOIN "Blob" b ON b.id = v."blobId"
      WHERE r."siteId" = ${site.id}`.execute(db)
    for (const { resourceId, isPublished, content } of blobs.rows) {
      for (const src of findBadImages(content).values()) {
        const usage = images.get(src) ?? {
          resourceId,
          isSiteConfig: false,
          isLive: false,
        }
        images.set(src, { ...usage, isLive: usage.isLive || isPublished })
      }
    }

    const repoRow = siteRepos.get(site.id)
    const domains = [
      ...new Set(
        [getHost(config.url), repoRow?.oldDomain].filter(
          (domain): domain is string => !!domain,
        ),
      ),
    ]
    for (const [src, usage] of images) {
      const line: PlanLine = { siteId: site.id, src, source: "none", ...usage }
      if (getDefaultReplacement(src)) {
        line.source = "default"
        out.write(`${JSON.stringify(line)}\n`)
        counts.default = (counts.default ?? 0) + 1
        continue
      }
      let found: Awaited<ReturnType<typeof findOriginal>>
      try {
        found = await findOriginal(src, domains, repoRow?.repo || undefined)
      } catch (error) {
        line.source = "error"
        line.error = String(error)
      }
      if (found) {
        line.source = found.source
        line.sourceUrl = found.sourceUrl
        const name = createHash("sha1").update(src).digest("hex")
        line.file = path.join(
          cache,
          String(site.id),
          `${name}${ACCEPTED_TYPES.get(found.type)}`,
        )
        fs.mkdirSync(path.dirname(line.file), { recursive: true })
        fs.writeFileSync(line.file, found.body)
        line.sha256 = sha256(found.body)
      }
      out.write(`${JSON.stringify(line)}\n`)
      counts[line.source] = (counts[line.source] ?? 0) + 1
    }
  }

  out.end()
  console.table(counts)
  console.log(`Plan written to ${planPath}; check it, then apply it.`)
}

const readJsonLines = async <T>(file: string) => {
  const lines: T[] = []
  if (!fs.existsSync(file)) {
    return lines
  }
  for await (const line of readline.createInterface({
    input: fs.createReadStream(file),
  })) {
    if (line.trim()) {
      lines.push(JSON.parse(line) as T)
    }
  }
  return lines
}

// Uploads like Studio's editor: an SVG is cleaned and written by the server,
// anything else goes through a presigned PUT. With the registry on, the
// upload is private like an editor's, unless a published page or the site
// config already shows the image.
const upload = async (
  line: PlanLine,
  body: Buffer,
  extension: string,
  userId: string,
  isRegistry: boolean,
) => {
  const fileName = path.basename(
    decodeURIComponent(line.src.replace(/[?#].*$/, "")),
  )
  const key = getFileKey({
    siteId: line.siteId,
    fileName: fileName.toLowerCase().endsWith(extension)
      ? fileName
      : `${fileName}${extension}`,
  })
  const tags = isRegistry && !line.isLive ? [PRIVATE_ASSET_TAG] : undefined

  const asset = isRegistry
    ? await db.transaction().execute((tx) =>
        registerAssetUpload(tx, {
          siteId: line.siteId,
          key,
          by: { id: userId },
          ...(line.isSiteConfig
            ? { source: "SITE_CONFIG" as const }
            : { resourceId: line.resourceId }),
        }),
      )
    : undefined

  if (extension === ".svg") {
    await putFileDirect({
      key,
      body: sanitizeSvg(body.toString("utf8")),
      tags,
    })
    // The server's own write is an SVG's completion, as in the editor.
    if (asset) {
      await markSvgUploaded(asset.id)
    }
  } else {
    const { presignedPutUrl, contentType, contentDisposition } =
      await getPresignedPutUrl({ key, fileSize: body.length, tags })
    const response = await fetch(presignedPutUrl, {
      method: "PUT",
      body: new Uint8Array(body),
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": contentDisposition,
      },
    })
    if (!response.ok) {
      throw new Error(`Upload of ${key} answered ${response.status}`)
    }
  }
  return `/${key}`
}

const apply = async () => {
  const planPath = getArg("plan")
  const userId = getArg("user-id")
  if (!planPath || !userId) {
    throw new Error("Pass --plan and --user-id")
  }
  const isRegistry = process.argv.includes("--registry")
  const uploadsPath = `${planPath}.uploads.jsonl`
  const backupPath = `image-backup-${new Date().toISOString().replaceAll(":", "-")}.jsonl`
  const backup = fs.createWriteStream(backupPath)

  // The new value for each refused image, per site.
  const replacements = new Map<number, Map<string, string>>()
  const setReplacement = (siteId: number, src: string, value: string) => {
    replacements.set(
      siteId,
      (replacements.get(siteId) ?? new Map<string, string>()).set(src, value),
    )
  }
  const uploads = await readJsonLines<PlanLine & { newSrc: string }>(
    uploadsPath,
  )
  for (const done of uploads) {
    setReplacement(done.siteId, done.src, done.newSrc)
  }

  const uploadLog = fs.createWriteStream(uploadsPath, { flags: "a" })
  const unanswered: string[] = []
  const changedFiles: string[] = []
  for (const line of await readJsonLines<PlanLine>(planPath)) {
    if (line.source === "error") {
      unanswered.push(`${line.siteId} ${line.src}`)
      continue
    }
    if (replacements.get(line.siteId)?.has(line.src)) {
      continue
    }

    let newSrc = PLACEHOLDER
    const defaultImage = getDefaultReplacement(line.src)
    if (line.source === "default" && defaultImage) {
      newSrc = defaultImage
    } else if (line.file) {
      const body = readReviewedFile(line)
      if (!body) {
        changedFiles.push(`${line.siteId} ${line.src} (${line.file})`)
        continue
      }
      newSrc = await upload(
        line,
        body,
        path.extname(line.file),
        userId,
        isRegistry,
      )
    } else if (line.source !== "none") {
      continue
    }
    setReplacement(line.siteId, line.src, newSrc)
    uploadLog.write(`${JSON.stringify({ ...line, newSrc })}\n`)
  }
  uploadLog.end()

  let updated = 0
  const conflicts: string[] = []
  for (const [siteId, bySrc] of replacements) {
    await db.transaction().execute(async (tx) => {
      // Skip the updatedAt triggers: Studio shows that time as when a page
      // was last edited, and this migration is not an edit.
      await sql`SET LOCAL session_replication_role = replica`.execute(tx)

      const site = await tx
        .selectFrom("Site")
        .select(["id", "config"])
        .where("id", "=", siteId)
        .executeTakeFirstOrThrow()
      const config = structuredClone(site.config) as Record<string, unknown>
      let isConfigChanged = false
      for (const key of SITE_IMAGE_KEYS) {
        const value = config[key]
        if (typeof value === "string" && bySrc.has(value)) {
          config[key] = bySrc.get(value)
          isConfigChanged = true
        }
      }
      if (isConfigChanged) {
        backup.write(`${JSON.stringify({ siteId, config: site.config })}\n`)
        // Only if no admin saved the settings since they were read.
        const result = await sql`UPDATE "Site"
          SET config = ${JSON.stringify(config)}::jsonb
          WHERE id = ${siteId}
            AND config = ${JSON.stringify(site.config)}::jsonb`.execute(tx)
        if (result.numAffectedRows === BigInt(1)) {
          updated++
        } else {
          conflicts.push(`site ${siteId} config`)
        }
      }

      const blobs = await sql<{ blobId: string; content: unknown }>`
        SELECT b.id::text AS "blobId", b.content
        FROM "Resource" r JOIN "Blob" b ON b.id = r."draftBlobId"
        WHERE r."siteId" = ${siteId}
        UNION ALL
        SELECT b.id::text, b.content
        FROM "Resource" r
        JOIN "Version" v ON v.id = r."publishedVersionId"
        JOIN "Blob" b ON b.id = v."blobId"
        WHERE r."siteId" = ${siteId}`.execute(tx)
      // A page's draft and published version can share a blob.
      const seen = new Set<string>()
      for (const { blobId, content } of blobs.rows) {
        if (seen.has(blobId)) {
          continue
        }
        seen.add(blobId)
        const next = structuredClone(content)
        let isChanged = false
        for (const [pointer, src] of findBadImages(content)) {
          const value = bySrc.get(src)
          if (value) {
            setAtPointer(next, pointer, value)
            isChanged = true
          }
        }
        if (!isChanged) {
          continue
        }
        backup.write(`${JSON.stringify({ blobId, content })}\n`)
        // Only if nobody saved the blob since it was read.
        const result = await sql`UPDATE "Blob"
          SET content = ${JSON.stringify(next)}::jsonb
          WHERE id = ${blobId}::bigint
            AND content = ${JSON.stringify(content)}::jsonb`.execute(tx)
        if (result.numAffectedRows === BigInt(1)) {
          updated++
        } else {
          conflicts.push(blobId)
        }
      }
    })
  }

  backup.end()
  console.log(
    `Updated ${updated} blobs and site configs; backup in ${backupPath}`,
  )
  if (changedFiles.length > 0) {
    console.log(
      `Left as they are, as their file changed since the plan (find again and review):\n${changedFiles.join("\n")}`,
    )
  }
  if (unanswered.length > 0) {
    console.log(
      `Left as they are, as their lookup failed (find again):\n${unanswered.join("\n")}`,
    )
  }
  if (conflicts.length > 0) {
    console.log(
      `Saved meanwhile, so left alone (apply again): ${conflicts.join(", ")}`,
    )
  }
}

const main = async () => {
  const command = process.argv[2]
  if (command === "find") {
    await find()
  } else if (command === "apply") {
    await apply()
  } else {
    throw new Error("Run with find or apply")
  }
  await db.destroy()
}

if (process.argv[1]?.endsWith("migrate-images.ts")) {
  void main()
}

export { findOriginal, getDefaultReplacement, readReviewedFile }
