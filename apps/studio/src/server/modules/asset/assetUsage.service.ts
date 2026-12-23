import type { GrowthBook } from "@growthbook/growthbook"
import type { SiteWideAssetSource } from "~/schemas/asset"
import { IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY } from "~/lib/growthbook"
import { createBaseLogger } from "~/lib/logger"
import { AssetLinkSource, AssetStatus } from "~prisma/generated/generatedEnums"

import type { DB, Transaction } from "../database"
import { lockAssets, recalculateUnreferencedAt } from "./assetLink.service"

const logger = createBaseLogger({ path: "assetUsage.service" })

const MAX_LOGGED_UNREGISTERED_FOLDERS = 10

// Finds `/<siteId>/<uuid>/` anywhere in a string, so it matches a relative
// path (`/1/<uuid>/a.png`), an absolute assets-domain URL and an href inside
// prose alike. The filename is not captured: an asset owns its whole folder.
const ASSET_FOLDER_PATTERN =
  /\/(\d+)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\//gi

// Returns this site's asset folders as `<siteId>/<uuid>/`, the key prefix of
// every object in the folder. Other sites' paths are outside tracked scope.
export const extractAssetFolders = (content: unknown, siteId: number) => {
  const folders = new Set<string>()

  for (const [, pathSiteId, uuid] of JSON.stringify(content).matchAll(
    ASSET_FOLDER_PATTERN,
  )) {
    if (Number(pathSiteId) === siteId) {
      folders.add(`${siteId}/${uuid}/`)
    }
  }

  return [...folders]
}

// Separate ORed LIKEs, not LIKE ANY, so Postgres uses Asset_s3Key_idx
const findAssetsInFolders = async (
  tx: Transaction<DB>,
  { siteId, folders }: { siteId: number; folders: string[] },
) => {
  if (folders.length === 0) return []

  const assets = await tx
    .selectFrom("Asset")
    .where("Asset.siteId", "=", siteId)
    .where((eb) =>
      eb.or(folders.map((folder) => eb("Asset.s3Key", "like", `${folder}%`))),
    )
    .select(["Asset.id", "Asset.s3Key"])
    .execute()

  const unregistered = folders.filter(
    (folder) => !assets.some(({ s3Key }) => s3Key.startsWith(folder)),
  )
  if (unregistered.length > 0) {
    logger.info(
      {
        siteId,
        count: unregistered.length,
        sample: unregistered.slice(0, MAX_LOGGED_UNREGISTERED_FOLDERS),
      },
      "Ignoring referenced asset folders with no registry row",
    )
  }

  return assets.map(({ id }) => id)
}

type UsageFlag = "usedInDraft" | "usedInPublished"

const usage = (flag: UsageFlag, value: boolean) =>
  flag === "usedInDraft" ? { usedInDraft: value } : { usedInPublished: value }

interface SyncAssetUsageProps {
  siteId: number
  content: unknown
  source: AssetLinkSource
  // Null for site-wide sources
  resourceId: string | null
  flag: UsageFlag
}

// Makes one source's links match its saved content. Runs in the content
// write's transaction so a failure rolls the save back.
const syncAssetUsage = async (
  tx: Transaction<DB>,
  { siteId, content, source, resourceId, flag }: SyncAssetUsageProps,
) => {
  const referencedIds = await findAssetsInFolders(tx, {
    siteId,
    folders: extractAssetFolders(content, siteId),
  })
  // Site-wide links have no resource, so the asset's site scopes them
  const siteAssetIds = tx
    .selectFrom("Asset")
    .where("Asset.siteId", "=", siteId)
    .select("Asset.id")
  const previouslyUsed = await tx
    .selectFrom("AssetLink")
    .where("AssetLink.source", "=", source)
    .where("AssetLink.resourceId", resourceId === null ? "is" : "=", resourceId)
    .where("AssetLink.assetId", "in", siteAssetIds)
    .where(`AssetLink.${flag}`, "=", true)
    .select("AssetLink.assetId")
    .execute()

  const lockedIds = await lockAssets(tx, [
    ...new Set([
      ...referencedIds,
      ...previouslyUsed.map(({ assetId }) => assetId),
    ]),
  ])
  if (lockedIds.length === 0) return

  // An asset removed between the lookup and the lock is no longer linkable
  const usedIds = referencedIds.filter((id) => lockedIds.includes(id))

  if (usedIds.length > 0) {
    await tx
      .insertInto("AssetLink")
      .values(
        usedIds.map((assetId) => ({
          assetId,
          resourceId,
          source,
          ...usage(flag, true),
        })),
      )
      .onConflict((oc) =>
        oc
          .columns(["assetId", "source", "resourceId"])
          .doUpdateSet(usage(flag, true))
          .where(`AssetLink.${flag}`, "=", false),
      )
      .execute()

    // Content only references a path after its upload succeeded
    await tx
      .updateTable("Asset")
      .set({ status: AssetStatus.UPLOADED })
      .where("Asset.id", "in", usedIds)
      .where("Asset.status", "=", AssetStatus.PENDING_UPLOAD)
      .execute()
  }

  await tx
    .updateTable("AssetLink")
    .set(usage(flag, false))
    .where("AssetLink.source", "=", source)
    .where("AssetLink.resourceId", resourceId === null ? "is" : "=", resourceId)
    .where("AssetLink.assetId", "in", siteAssetIds)
    .where(`AssetLink.${flag}`, "=", true)
    .$if(usedIds.length > 0, (qb) =>
      qb.where("AssetLink.assetId", "not in", usedIds),
    )
    .execute()

  await recalculateUnreferencedAt(tx, lockedIds)
}

interface SyncDraftAssetLinksProps {
  gb: GrowthBook
  siteId: number
  resourceId: string
  content: unknown
}

export const syncDraftAssetLinks = async (
  tx: Transaction<DB>,
  { gb, siteId, resourceId, content }: SyncDraftAssetLinksProps,
) => {
  if (!gb.isOn(IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY)) return

  await syncAssetUsage(tx, {
    siteId,
    content,
    source: AssetLinkSource.RESOURCE,
    resourceId,
    flag: "usedInDraft",
  })
}

interface SyncSiteWideAssetLinksProps {
  gb: GrowthBook
  siteId: number
  source: SiteWideAssetSource
  content: unknown
}

// Site-wide content has no draft: saving it publishes it
export const syncSiteWideAssetLinks = async (
  tx: Transaction<DB>,
  { gb, siteId, source, content }: SyncSiteWideAssetLinksProps,
) => {
  if (!gb.isOn(IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY)) return

  await syncAssetUsage(tx, {
    siteId,
    content,
    source,
    resourceId: null,
    flag: "usedInPublished",
  })
}

const lockResourceAssets = async (tx: Transaction<DB>, resourceId: string) => {
  const links = await tx
    .selectFrom("AssetLink")
    .where("AssetLink.resourceId", "=", resourceId)
    .select("AssetLink.assetId")
    .execute()

  return lockAssets(
    tx,
    links.map(({ assetId }) => assetId),
  )
}

interface ResourceUsageTransitionProps {
  gb: GrowthBook
  resourceId: string
}

// Publish turns the draft Blob into the published version and leaves no draft
export const publishResourceAssetUsage = async (
  tx: Transaction<DB>,
  { gb, resourceId }: ResourceUsageTransitionProps,
) => {
  if (!gb.isOn(IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY)) return

  const lockedIds = await lockResourceAssets(tx, resourceId)
  if (lockedIds.length === 0) return

  // Postgres evaluates every SET expression against the old row
  await tx
    .updateTable("AssetLink")
    .set((eb) => ({
      usedInPublished: eb.ref("AssetLink.usedInDraft"),
      usedInDraft: false,
    }))
    .where("AssetLink.resourceId", "=", resourceId)
    .execute()

  await recalculateUnreferencedAt(tx, lockedIds)
}

// Unpublish keeps an existing draft; without one, the new draft is a clone of
// the published Blob and inherits its usage
export const unpublishResourceAssetUsage = async (
  tx: Transaction<DB>,
  {
    gb,
    resourceId,
    hadDraft,
  }: ResourceUsageTransitionProps & { hadDraft: boolean },
) => {
  if (!gb.isOn(IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY)) return

  const lockedIds = await lockResourceAssets(tx, resourceId)
  if (lockedIds.length === 0) return

  await tx
    .updateTable("AssetLink")
    .set((eb) => ({
      usedInDraft: hadDraft
        ? eb.ref("AssetLink.usedInDraft")
        : eb.ref("AssetLink.usedInPublished"),
      usedInPublished: false,
    }))
    .where("AssetLink.resourceId", "=", resourceId)
    .execute()

  await recalculateUnreferencedAt(tx, lockedIds)
}
