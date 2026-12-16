import { TRPCError } from "@trpc/server"
import { IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY } from "~/lib/growthbook"
import {
  deleteAssetsByUrlSchema,
  getPresignedGetUrlSchema,
  getPresignedPutUrlSchema,
  getPresignedPutUrlForBakeSchema,
  uploadSvgSchema,
} from "~/schemas/asset"
import { protectedProcedure, router } from "~/server/trpc"
import { IsomerAdminRole } from "~prisma/generated/generatedEnums"

import { invalidateAssetPaths } from "../aws/cloudfront.service"
import { db } from "../database"
import { validateUserIsIsomerAdmin } from "../permissions/permissions.service"
import {
  deleteAssetsByUrl,
  deriveBakeKey,
  doAllFileKeysBelongToSite,
  getFileKey,
  getPresignedGetUrl,
  getPresignedPutUrl,
  markSvgUploaded,
  PRIVATE_ASSET_TAG,
  putFileDirect,
  registerAssetUpload,
  sanitizeSvg,
  validateUserPermissionsForAsset,
} from "./asset.service"

export const assetRouter = router({
  getPresignedPutUrl: protectedProcedure
    .input(getPresignedPutUrlSchema)
    .mutation(
      async ({
        ctx,
        input: { tags, siteId, fileName, fileSize, resourceId, source },
      }) => {
        await validateUserPermissionsForAsset({
          siteId,
          resourceId,
          action: "create",
          userId: ctx.user.id,
        })

        const fileKey = getFileKey({ siteId, fileName })
        const isRegistryEnabled = ctx.gb.isOn(
          IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY,
        )

        if (isRegistryEnabled) {
          if (resourceId === undefined && source === undefined) {
            ctx.logger.warn(
              { siteId, fileName },
              "Upload has no link target; registering the asset without a link",
            )
          }

          await db.transaction().execute((tx) =>
            registerAssetUpload(tx, {
              siteId,
              key: fileKey,
              by: ctx.user,
              resourceId,
              source,
            }),
          )
        }

        const uploadConfig = await getPresignedPutUrl({
          key: fileKey,
          fileSize,
          tags: isRegistryEnabled ? [...(tags ?? []), PRIVATE_ASSET_TAG] : tags,
        })

        ctx.logger.info(
          {
            userId: ctx.session?.userId,
            siteId,
            fileName,
            fileKey,
          },
          `Generated upload config for ${fileKey} for site ${siteId}`,
        )

        return { fileKey, uploadConfig }
      },
    ),

  // Modelled as a mutation rather than a query: it has user-visible side
  // effects (logs, expiring URL) and is invoked imperatively per click.
  getPresignedGetUrl: protectedProcedure
    .input(getPresignedGetUrlSchema)
    .mutation(async ({ ctx, input: { siteId, fileKey } }) => {
      await validateUserPermissionsForAsset({
        siteId,
        action: "read",
        userId: ctx.user.id,
      })

      if (!doAllFileKeysBelongToSite({ fileKeys: [fileKey], siteId })) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message:
            "The file key does not belong to the specified site. You may only access assets for the site you are authorized for.",
        })
      }

      const presignedGetUrl = await getPresignedGetUrl({ key: fileKey })

      ctx.logger.info(
        {
          userId: ctx.session?.userId,
          siteId,
          fileKey,
        },
        `Generated presigned GET URL for ${fileKey} for site ${siteId}`,
      )

      return { presignedGetUrl }
    }),

  getPresignedPutUrlForBake: protectedProcedure
    .input(getPresignedPutUrlForBakeSchema)
    .meta({ rateLimitOptions: { max: 10, windowMs: 60_000 } })
    .mutation(
      async ({
        ctx,
        input: { siteId, resourceId, src, originalKey, ext, fileSize },
      }) => {
        // Ownership of `src` is NOT re-verified against the resource's
        // persisted blob here (deliberate: a just-uploaded-but-not-yet-saved
        // image has no persisted reference yet, and requiring a page save
        // first was judged worse UX than this). The resourceId/siteId
        // "create" permission check below is the sole gate; deriveBakeKey
        // still confirms `src` resolves to a key under this siteId.
        await validateUserPermissionsForAsset({
          siteId,
          resourceId,
          action: "create",
          userId: ctx.user.id,
        })

        const fileKey = deriveBakeKey({ src, originalKey, ext, siteId })

        // A bake lands in the original's folder, so it is private like the
        // original until a published page uses it
        const uploadConfig = await getPresignedPutUrl({
          key: fileKey,
          fileSize,
          tags: ctx.gb.isOn(IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY)
            ? [PRIVATE_ASSET_TAG]
            : undefined,
        })

        ctx.logger.info(
          {
            userId: ctx.session?.userId,
            siteId,
            resourceId,
            fileKey,
          },
          `Generated upload config for bake ${fileKey} for site ${siteId}`,
        )

        return { fileKey, uploadConfig }
      },
    ),

  // OGP-admin-only tool: soft-deletes arbitrary asset URLs across any site
  // (moderation/PDPA takedowns). Rate-limited since it drives S3 + CloudFront
  // calls per submitted URL.
  deleteAssetsByUrl: protectedProcedure
    .input(deleteAssetsByUrlSchema)
    .meta({ rateLimitOptions: { max: 10, windowMs: 60_000 } })
    .mutation(async ({ ctx, input: { urls } }) => {
      await validateUserIsIsomerAdmin({
        userId: ctx.user.id,
        roles: [IsomerAdminRole.Core],
      })

      const results = await deleteAssetsByUrl(urls)

      // Failed results are invalidated too: tagging may have stopped partway
      // through a folder, and evicting an untagged object is harmless
      const attemptedKeys = new Set(
        results.flatMap(({ key }) => (key ? [key] : [])),
      )
      const invalidation = await invalidateAssetPaths(ctx.logger, attemptedKeys)

      const failedCount = results.filter((result) => !result.success).length
      ctx.logger.info(
        {
          userId: ctx.user.id,
          urls,
          results,
          invalidation,
        },
        `Admin asset deletion: ${
          results.length - failedCount
        } succeeded, ${failedCount} failed`,
      )

      return { results, invalidation }
    }),

  uploadSvg: protectedProcedure
    .input(uploadSvgSchema)
    // Arbitrary: 10 SVG uploads per user per minute. SVG sanitization is
    // CPU-intensive relative to presigned URL issuance, so a tighter limit
    // applies here. Adjust freely based on observed usage patterns.
    .meta({ rateLimitOptions: { max: 10, windowMs: 60_000 } })
    .mutation(
      async ({
        ctx,
        input: { siteId, fileName, content, resourceId, source, tags },
      }) => {
        await validateUserPermissionsForAsset({
          siteId,
          resourceId,
          action: "create",
          userId: ctx.user.id,
        })

        const fileKey = getFileKey({ siteId, fileName })
        const sanitized = sanitizeSvg(content)
        const isRegistryEnabled = ctx.gb.isOn(
          IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY,
        )

        if (
          isRegistryEnabled &&
          resourceId === undefined &&
          source === undefined
        ) {
          ctx.logger.warn(
            { siteId, fileName },
            "Upload has no link target; registering the asset without a link",
          )
        }

        const asset = isRegistryEnabled
          ? await db.transaction().execute((tx) =>
              registerAssetUpload(tx, {
                siteId,
                key: fileKey,
                by: ctx.user,
                resourceId,
                source,
              }),
            )
          : undefined

        // A failed write leaves the asset pending for the reconcile job
        await putFileDirect({
          key: fileKey,
          body: sanitized,
          tags: isRegistryEnabled ? [...(tags ?? []), PRIVATE_ASSET_TAG] : tags,
        })

        if (asset) {
          await markSvgUploaded(asset.id)
        }

        ctx.logger.info(
          {
            userId: ctx.session?.userId,
            siteId,
            fileName,
            fileKey,
          },
          `Uploaded sanitized SVG ${fileKey} for site ${siteId}`,
        )

        return { fileKey }
      },
    ),
})
