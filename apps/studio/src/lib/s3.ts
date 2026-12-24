import type {
  CopyObjectCommandInput,
  GetObjectCommandInput,
  HeadObjectCommandInput,
  ListObjectsV2CommandInput,
  PutObjectCommandInput,
  PutObjectTaggingCommandInput,
} from "@aws-sdk/client-s3"
import type { Readable } from "node:stream"
import {
  CopyObjectCommand,
  GetObjectCommand,
  GetObjectTaggingCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  PutObjectRetentionCommand,
  PutObjectTaggingCommand,
  S3Client,
} from "@aws-sdk/client-s3"
import { Upload } from "@aws-sdk/lib-storage"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { create as createContentDisposition } from "content-disposition"
import { addDays } from "date-fns"
import { env } from "~/env.mjs"

const DELETE_TAG = "deletedAt"
const EGAZETTE_COMPLIANCE_HOLD_IN_DAYS = 10000

// Unlike Key params (which the SDK URL-encodes), CopySource is sent verbatim
// as the x-amz-copy-source header, so keys with spaces or reserved characters
// (e.g. "2026/Government Gazette/...") must be encoded per path segment here.
const getEncodedCopySource = (Bucket: string, Key: string) =>
  `${Bucket}/${Key?.split("/").map(encodeURIComponent).join("/")}`

// R2 credentials are only set for preview, but the choice of backend is
// driven by their presence rather than the environment name. Exported so
// other modules don't have to re-derive this from the raw env vars.
export const isR2Configured = !!(
  env.R2_ACCOUNT_ID &&
  env.R2_ACCESS_KEY_ID &&
  env.R2_SECRET_ACCESS_KEY
)

const storage = new S3Client(
  isR2Configured
    ? {
        region: "auto",
        endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
        forcePathStyle: true,
        credentials: {
          accessKeyId: env.R2_ACCESS_KEY_ID ?? "",
          secretAccessKey: env.R2_SECRET_ACCESS_KEY ?? "",
        },
      }
    : { region: env.NEXT_PUBLIC_S3_REGION },
)

export const generateSignedPutUrl = async (
  input: Pick<
    PutObjectCommandInput,
    | "Bucket"
    | "Key"
    | "ContentType"
    | "ContentDisposition"
    | "ContentLength"
    | "Tagging"
    | "IfMatch"
    | "IfNoneMatch"
  >,
  expiresIn = 60 * 5,
): Promise<string> => {
  return getSignedUrl(storage, new PutObjectCommand(input), {
    expiresIn: Math.min(expiresIn, 60 * 5),
    // Sign upload metadata, size and any write precondition so the client
    // cannot override them or drop the overwrite protection.
    signableHeaders: new Set([
      "content-type",
      "content-disposition",
      "content-length",
      "if-match",
      "if-none-match",
    ]),
  })
}

export interface GazetteObjectState {
  eTag?: string
  isPublished: boolean
  scheduledAt?: Date
}

// Returns null when the object does not exist. A gazette PDF is uploaded
// tagged scheduledAt; publishing strips the tag (setAssetAsPublished), while
// cancel and delete add deletedAt. So an object with neither tag, or a
// scheduledAt already past, is live.
export const getGazetteObjectState = async ({
  Bucket,
  Key,
}: Pick<
  HeadObjectCommandInput,
  "Bucket" | "Key"
>): Promise<GazetteObjectState | null> => {
  let head
  try {
    head = await storage.send(new HeadObjectCommand({ Bucket, Key }))
  } catch (error) {
    if (isNotFoundError(error)) {
      return null
    }
    throw error
  }

  // R2 has no tagging API and never publishes (see setAssetAsPublished).
  if (isR2Configured) {
    return { eTag: head.ETag, isPublished: false }
  }

  const { TagSet = [] } = await storage.send(
    new GetObjectTaggingCommand({ Bucket, Key, VersionId: head.VersionId }),
  )
  const tags = new Map(TagSet.map(({ Key, Value }) => [Key, Value]))
  if (tags.has(DELETE_TAG)) {
    return { eTag: head.ETag, isPublished: false }
  }

  const scheduledAtTag = tags.get("scheduledAt")
  const scheduledAt = scheduledAtTag
    ? new Date(Number(scheduledAtTag))
    : undefined
  return {
    eTag: head.ETag,
    isPublished: !scheduledAt || scheduledAt.getTime() <= Date.now(),
    scheduledAt,
  }
}

export const generateSignedGetUrl = async (
  { Bucket, Key }: Pick<GetObjectCommandInput, "Bucket" | "Key">,
  // Default kept at 5 minutes so all existing callers are unchanged.
  expiresIn: number = 60 * 5,
): Promise<string> => {
  return getSignedUrl(
    storage,
    new GetObjectCommand({
      Bucket,
      Key,
    }),
    {
      expiresIn,
    },
  )
}

export const deleteFile = async ({
  Key,
  Bucket,
}: Pick<PutObjectTaggingCommandInput, "Key" | "Bucket">) => {
  // R2 doesn't implement the S3 object tagging API (GetObjectTagging/
  // PutObjectTagging), so this soft-delete tagging can't work there anyway.
  // It's also tied to the scheduled-publishing/gazette retention workflow,
  // which is meaningless for ephemeral preview data, so skip to a no-op.
  if (isR2Configured) return
  const objectTag = await storage.send(
    new GetObjectTaggingCommand({
      Bucket,
      Key,
    }),
  )

  const originalTagSet = objectTag.TagSet ?? []

  // If the file is already soft-deleted, short-circuit and skip the (paid,
  // expensive) PutObjectTagging call. The cheap GetObjectTagging above is
  // unavoidable, but re-tagging an already-deleted key would only overwrite
  // the original deletion timestamp with a fresh one — so skipping is both
  // cheaper and more correct (it preserves the original deletedAt).
  const isAlreadyDeleted = originalTagSet.some(({ Key }) => Key === DELETE_TAG)
  if (isAlreadyDeleted) {
    return
  }

  return storage.send(
    new PutObjectTaggingCommand({
      Bucket,
      Key,
      // NOTE: We perform a soft delete here so the file can be kept available
      // until the page is published
      Tagging: {
        TagSet: [
          ...originalTagSet,
          {
            Key: DELETE_TAG,
            // NOTE: milliseconds since epoch
            Value: Date.now().toString(),
          },
        ],
      },
    }),
  )
}

// NOTE: In order to set the asset as published, we have to do 3 things:
// 1. we rewrite the Content-Disposition (when given) so downloads are named
//    after the gazette title rather than the raw S3 key
// 2. we have to set the object lock retention
// 3. we have to remove the scheduledAt tag
// this is required to guarantee that the gazettes
// can be seen and cannot be deleted
export const setAssetAsPublished = async ({
  Key,
  Bucket,
  ContentDisposition,
}: Pick<PutObjectTaggingCommandInput, "Key" | "Bucket"> &
  Pick<PutObjectCommandInput, "ContentDisposition">) => {
  // Skip on R2: the COMPLIANCE-mode Object Lock below is irreversible for
  // ~27 years — applying it to a shared preview bucket would permanently
  // lock every test upload. The GuardDuty malware-scan tag check is also
  // moot, since GuardDuty is an AWS-only service that never scans R2 objects.
  if (isR2Configured) return
  if (!Bucket) throw new Error("Bucket must be defined")
  if (!Key) throw new Error("Key must be defined")

  const objectTag = await storage.send(
    new GetObjectTaggingCommand({
      Bucket,
      Key,
    }),
  )

  const originalTagSet = objectTag.TagSet ?? []

  // NOTE: All published gazettes are immutable so we need to retain this guarantee
  // without risk of malware being hosted.
  // We do this by disallowing the publish if the malware scan did not succeed
  // for any reason.
  // If malware was detected, this will also trip a datadog notification
  const hasFailedScan = originalTagSet.some(
    (tag) =>
      tag.Key === "GuardDutyMalwareScanStatus" &&
      tag.Value !== "NO_THREATS_FOUND",
  )
  if (hasFailedScan) {
    throw new Error("Cannot publish asset with failed malware scan")
  }

  // NOTE: S3 object metadata is immutable, so rewriting Content-Disposition
  // requires a self-copy with MetadataDirective REPLACE. This must happen
  // before the retention lock below — once the object lock is applied the
  // object can no longer be overwritten. REPLACE drops all existing metadata,
  // so ContentType and user metadata are read back and re-supplied; object
  // tags carry over via the default TaggingDirective (COPY).
  if (ContentDisposition) {
    const head = await storage.send(new HeadObjectCommand({ Bucket, Key }))
    // Skip the (paid) self-copy when the disposition is already correct,
    // e.g. on a pg-boss retry after an earlier attempt already rewrote it.
    if (head.ContentDisposition !== ContentDisposition) {
      await storage.send(
        new CopyObjectCommand({
          Bucket,
          CopySource: getEncodedCopySource(Bucket, Key),
          Key,
          MetadataDirective: "REPLACE",
          ContentDisposition,
          // Only re-supply ContentType/Metadata when HeadObject actually
          // returned them. Passing an explicit `undefined` value (rather
          // than omitting the key) for these fields is a known
          // aws-sdk-js-v3 SignatureDoesNotMatch trigger on
          // CopyObjectCommand.
          ...(head.ContentType ? { ContentType: head.ContentType } : {}),
          ...(head.Metadata && Object.keys(head.Metadata).length > 0
            ? { Metadata: head.Metadata }
            : {}),
        }),
      )
    }
  }

  // NOTE: Lock first to preserve guarantee that once published
  // the gazette cannot be deleted
  await storage.send(
    new PutObjectRetentionCommand({
      Bucket,
      Key,
      Retention: {
        // COMPLIANCE in prod hard-locks the object until RetainUntilDate —
        // even the root account cannot delete or overwrite it. Non-prod uses
        // GOVERNANCE so dev/staging buckets don't accumulate test gazettes
        // that are unremovable for the full retention window.
        Mode:
          env.NEXT_PUBLIC_APP_ENV === "production"
            ? "COMPLIANCE"
            : "GOVERNANCE",
        // 10000 days from time of publish
        RetainUntilDate: addDays(new Date(), EGAZETTE_COMPLIANCE_HOLD_IN_DAYS),
      },
    }),
  )

  await storage.send(
    new PutObjectTaggingCommand({
      Bucket,
      Key,
      // NOTE: We perform a soft delete here so the file can be kept available
      // until the page is published
      Tagging: {
        TagSet: [...originalTagSet.filter(({ Key }) => Key !== "scheduledAt")],
      },
    }),
  )

  return
}

// A HeadObject error means "object is genuinely absent" only for a real
// not-found: AWS SDK v3 surfaces this as an error named "NotFound"/"NoSuchKey"
// or an HTTP 404. Every other failure (throttling, network blips, auth) is
// transient/operational and MUST propagate — swallowing it as `null` would let
// callers mistake a present object for a missing one.
export const isNotFoundError = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) return false
  const { name, $metadata } = error as {
    name?: unknown
    $metadata?: { httpStatusCode?: unknown }
  }
  return (
    name === "NotFound" ||
    name === "NoSuchKey" ||
    $metadata?.httpStatusCode === 404
  )
}

export const listObjectKeys = async ({
  Bucket,
  Prefix,
}: Pick<ListObjectsV2CommandInput, "Bucket" | "Prefix">): Promise<string[]> => {
  const keys: string[] = []
  let ContinuationToken: string | undefined

  do {
    const response = await storage.send(
      new ListObjectsV2Command({ Bucket, Prefix, ContinuationToken }),
    )
    keys.push(
      ...(response.Contents ?? []).flatMap(({ Key }) => (Key ? [Key] : [])),
    )
    ContinuationToken = response.IsTruncated
      ? response.NextContinuationToken
      : undefined
  } while (ContinuationToken)

  return keys
}

export const getFileSize = async ({
  Key,
  Bucket,
}: Pick<HeadObjectCommandInput, "Key" | "Bucket">): Promise<number | null> => {
  try {
    const response = await storage.send(new HeadObjectCommand({ Bucket, Key }))
    return response.ContentLength ?? null
  } catch (error) {
    if (isNotFoundError(error)) {
      return null
    }
    throw error
  }
}

export const copyFile = async ({
  SourceKey,
  DestKey,
  Bucket,
}: Pick<CopyObjectCommandInput, "Bucket"> & {
  SourceKey: string
  DestKey: string
}) => {
  if (!Bucket) throw new Error("Bucket must be defined")

  return storage.send(
    new CopyObjectCommand({
      Bucket,
      CopySource: getEncodedCopySource(Bucket, SourceKey),
      Key: DestKey,
    }),
  )
}

export const markScheduledAssetAsCancelled = async ({
  Key,
  Bucket,
}: Pick<PutObjectTaggingCommandInput, "Key" | "Bucket">) => {
  // R2 doesn't implement the S3 object tagging API, so this can't work
  // there anyway. It's also tied to the scheduled-publishing workflow,
  // which is meaningless for ephemeral preview data.
  if (isR2Configured) return
  const objectTag = await storage.send(
    new GetObjectTaggingCommand({
      Bucket,
      Key,
    }),
  )

  const originalTagSet = objectTag.TagSet ?? []
  // Preserve an existing deletedAt timestamp — the file may have been
  // soft-deleted before, and the original deletion time is more meaningful
  // than the cancellation moment.
  const existingDeletedAt = originalTagSet.find(
    ({ Key }) => Key === DELETE_TAG,
  )?.Value

  return storage.send(
    new PutObjectTaggingCommand({
      Bucket,
      Key,
      // NOTE: Remove scheduledAt tag and set deletedAt tag to mark the asset as cancelled
      Tagging: {
        TagSet: [
          ...originalTagSet.filter(
            ({ Key }) => Key !== "scheduledAt" && Key !== DELETE_TAG,
          ),
          {
            Key: DELETE_TAG,
            Value: existingDeletedAt ?? Date.now().toString(),
          },
        ],
      },
    }),
  )
}

export const getBlob = async (bucketName: string, key: string) => {
  try {
    const data = await storage.send(
      new GetObjectCommand({ Bucket: bucketName, Key: key }),
    )
    const byteArr = await data.Body?.transformToByteArray()
    if (!byteArr) {
      throw new Error("Error when transforming blob to byte array")
    }
    return byteArr
  } catch (err) {
    console.error({
      message: "Error when getting blob",
      error: err,
      merged: { bucketName, key },
    })
    throw err
  }
}

export const putObjectDirect = async (
  props: Pick<
    PutObjectCommandInput,
    | "Bucket"
    | "Key"
    | "Body"
    | "ContentType"
    | "ContentDisposition"
    | "Tagging"
    | "CacheControl"
    | "IfMatch"
    | "IfNoneMatch"
  >,
): Promise<void> => {
  await storage.send(new PutObjectCommand(props))
}

// Returns null when the object does not exist.
export const getTextObject = async (
  bucketName: string,
  key: string,
): Promise<{ body: string; eTag?: string } | null> => {
  try {
    const data = await storage.send(
      new GetObjectCommand({ Bucket: bucketName, Key: key }),
    )
    return {
      body: (await data.Body?.transformToString()) ?? "",
      eTag: data.ETag,
    }
  } catch (error) {
    if (isNotFoundError(error)) {
      return null
    }
    throw error
  }
}

const HTTP_PRECONDITION_FAILED = 412
const HTTP_CONFLICT = 409

// S3 answers a failed If-Match / If-None-Match with 412, or 409 when a
// concurrent conditional write to the same key wins the race.
export const isConditionalWriteFailedError = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) {
    return false
  }
  const { $metadata } = error as { $metadata?: { httpStatusCode?: unknown } }
  return (
    $metadata?.httpStatusCode === HTTP_PRECONDITION_FAILED ||
    $metadata?.httpStatusCode === HTTP_CONFLICT
  )
}

// Resolves the private studio assets bucket — a dedicated bucket for
// Studio-generated artifacts (provisioned in isomer-next-infra, published to
// the env via SSM), separate from the public-facing website assets bucket; it
// has no CDN or public access point in front of it. Audit-log CSV exports
// live in it under the `audit-log-exports/` key prefix (see ADR 0007).
// Throws a clear error if the env var is unset, so misconfiguration fails
// loudly at call time rather than silently uploading to `undefined`. Exposed
// so the orchestrator (next layer) can build keys / sign URLs against the
// same bucket.
export const getStudioAssetsBucketName = (): string => {
  const bucket = env.S3_STUDIO_ASSETS_BUCKET_NAME
  if (!bucket) {
    throw new Error("S3_STUDIO_ASSETS_BUCKET_NAME is not configured")
  }
  return bucket
}

// Uploads a generated audit-log CSV export to the private studio assets
// bucket. The download disposition uses the key's basename as the filename so
// the browser saves a sensibly-named .csv rather than the full object key.
//
// `body` is streamed (the fulfilment path pipes a Postgres cursor through CSV
// serialisation straight into here), so we use lib-storage's `Upload` rather
// than a one-shot `PutObjectCommand`: it consumes a `Readable` without
// buffering the whole file, switching to a multipart upload automatically once
// the stream exceeds a single part and falling back to a single `PutObject`
// for small bodies. A plain string body is still accepted.
export const uploadAuditLogExport = async ({
  key,
  body,
}: {
  key: string
  body: Readable | string
}): Promise<void> => {
  const Bucket = getStudioAssetsBucketName()
  const filename = key.split("/").pop() ?? key
  const upload = new Upload({
    client: storage,
    params: {
      Bucket,
      Key: key,
      Body: body,
      ContentType: "text/csv",
      // Key segments can carry arbitrary site names (see
      // auditLogExport.service.ts); a raw template string would let a `"` in
      // `filename` break out of the quoted value. `createContentDisposition`
      // escapes quotes/backslashes and RFC 5987-encodes non-ASCII/control
      // chars instead (same fix as getContentDispositionForTitle in
      // packages/algolia/src/gazette.ts).
      ContentDisposition: createContentDisposition(filename, {
        type: "attachment",
      }),
    },
  })
  await upload.done()
}
