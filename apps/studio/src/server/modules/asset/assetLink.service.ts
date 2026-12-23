import type { ExpressionBuilder } from "kysely"
import { AssetStatus } from "~prisma/generated/generatedEnums"

import type { DB, Transaction } from "../database"

// Kept apart from asset.service so that delete paths, scripts and e2e fixtures
// can clear links without loading the S3 client or the components package.

// AssetLink.resourceId is RESTRICT, so a delete must clear links for the
// resource and every descendant that Resource.parent will cascade to.
// Removing the assets this orphans is left to the removal flow.
export const deleteAssetLinksForResourceTree = async (
  tx: Transaction<DB>,
  { siteId, resourceIds }: { siteId: number; resourceIds: string[] },
) => {
  if (resourceIds.length === 0) return

  const withSubtree = () =>
    tx.withRecursive("subtree", (eb) =>
      eb
        .selectFrom("Resource")
        .where("Resource.siteId", "=", siteId)
        .where("Resource.id", "in", resourceIds)
        .select("Resource.id")
        // `union` dedupes, so a cyclic parent chain cannot recurse forever
        .union((fb) =>
          fb
            .selectFrom("Resource")
            .innerJoin("subtree", "subtree.id", "Resource.parentId")
            .where("Resource.siteId", "=", siteId)
            .select("Resource.id"),
        ),
    )

  // Locked before the delete so a concurrent save sharing these assets sees
  // the links gone, or this transaction sees its update, never neither
  const linked = await withSubtree()
    .selectFrom("AssetLink")
    .where("AssetLink.resourceId", "in", (eb) =>
      eb.selectFrom("subtree").select("subtree.id"),
    )
    .select("AssetLink.assetId")
    .execute()
  await lockAssets(
    tx,
    linked.map(({ assetId }) => assetId),
  )

  const deletedLinks = await withSubtree()
    .deleteFrom("AssetLink")
    .where("AssetLink.resourceId", "in", (eb) =>
      eb.selectFrom("subtree").select("subtree.id"),
    )
    .returning("AssetLink.assetId")
    .execute()

  const assetIds = [...new Set(deletedLinks.map(({ assetId }) => assetId))]
  await recalculateUnreferencedAt(tx, assetIds)
}

// Every writer locks in id order, so two transactions sharing assets cannot
// deadlock each other. Returns the ids that still exist.
export const lockAssets = async (tx: Transaction<DB>, assetIds: string[]) => {
  if (assetIds.length === 0) return []

  const locked = await tx
    .selectFrom("Asset")
    .where("Asset.id", "in", assetIds)
    .orderBy("Asset.id")
    .forUpdate()
    .select("Asset.id")
    .execute()

  return locked.map(({ id }) => id)
}

const hasCurrentUsage = (eb: ExpressionBuilder<DB, "Asset">) =>
  eb.exists(
    eb
      .selectFrom("AssetLink")
      .whereRef("AssetLink.assetId", "=", "Asset.id")
      .where((ub) =>
        ub.or([
          ub("AssetLink.usedInDraft", "=", true),
          ub("AssetLink.usedInPublished", "=", true),
        ]),
      )
      .select("AssetLink.id"),
  )

// Any current usage stops the 90-day clock. An unused upload starts it, or
// keeps an earlier start; pending uploads are left alone.
export const recalculateUnreferencedAt = async (
  tx: Transaction<DB>,
  assetIds: string[],
) => {
  if (assetIds.length === 0) return

  await tx
    .updateTable("Asset")
    .set({ unreferencedAt: null })
    .where("Asset.id", "in", assetIds)
    .where("Asset.unreferencedAt", "is not", null)
    .where(hasCurrentUsage)
    .execute()

  await tx
    .updateTable("Asset")
    .set({ unreferencedAt: new Date() })
    .where("Asset.id", "in", assetIds)
    .where("Asset.status", "=", AssetStatus.UPLOADED)
    .where("Asset.unreferencedAt", "is", null)
    .where((eb) => eb.not(hasCurrentUsage(eb)))
    .execute()
}
