import type { ServerResponse } from "http"
import { TRPCError } from "@trpc/server"
import {
  CREATE_PAGE_FROM_DOCUMENT_FALLBACK,
  CREATE_PAGE_FROM_DOCUMENT_FEATURE_KEY,
  isDocumentPageEnabledForSite,
} from "~/lib/growthbook"
import { generatePageFromDocumentSchema } from "~/schemas/ai"
import { protectedProcedure, router } from "~/server/trpc"

import { db } from "../database"
import { bulkValidateUserPermissionsForResources } from "../permissions/permissions.service"
import { generatePageFromDocument } from "./ai.service"

// The response closes when the client disconnects or when we finish writing.
// Abort only in the first case, so that cancelling stops the model call.
const abortSignalFromResponse = (res: ServerResponse): AbortSignal => {
  const controller = new AbortController()
  res.on("close", () => {
    if (!res.writableEnded) controller.abort()
  })
  return controller.signal
}

export const aiRouter = router({
  generatePageFromDocument: protectedProcedure
    .input(generatePageFromDocumentSchema)
    .meta({ rateLimitOptions: { max: 5, windowMs: 600_000, perUser: true } })
    .mutation(
      async ({ ctx, input: { siteId, folderId, permalink, ...document } }) => {
        const parentId = folderId ? String(folderId) : null
        await bulkValidateUserPermissionsForResources({
          siteId,
          action: "create",
          userId: ctx.user.id,
          resourceIds: [parentId],
        })

        const feature = ctx.gb.getFeatureValue(
          CREATE_PAGE_FROM_DOCUMENT_FEATURE_KEY,
          CREATE_PAGE_FROM_DOCUMENT_FALLBACK,
        )
        if (!isDocumentPageEnabledForSite(feature, siteId)) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Creating pages from documents isn't available here",
          })
        }

        const existing = await db
          .selectFrom("Resource")
          .where("siteId", "=", siteId)
          .where("parentId", parentId ? "=" : "is", parentId)
          .where("permalink", "=", permalink)
          .select("id")
          .executeTakeFirst()
        if (existing) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "A resource with the same permalink already exists",
          })
        }

        return generatePageFromDocument({
          ...document,
          logger: ctx.logger,
          abortSignal: abortSignalFromResponse(ctx.res),
        })
      },
    ),
})
