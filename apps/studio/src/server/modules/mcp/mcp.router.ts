import { TRPCError } from "@trpc/server"
import { IS_MCP_ENABLED_FEATURE_KEY } from "~/lib/growthbook"
import { setAllMcpGrantsSchema, setMcpGrantSchema } from "~/schemas/mcp"
import { protectedProcedure, router } from "~/server/trpc"

import { validateUserPermissionsForSite } from "../site/site.service"
import { listMcpGrants, setAllMcpGrants, setMcpGrant } from "./mcp.service"

// Grants live behind the browser session, which has passed Studio's full
// sign-in (Singpass included); MCP tokens alone carry no second factor.
const mcpGrantProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  // The request-scoped instance has no attributes; targeting matches on email.
  await ctx.gb.setAttributes({ email: ctx.user.email })
  if (!ctx.gb.getFeatureValue(IS_MCP_ENABLED_FEATURE_KEY, false)) {
    throw new TRPCError({ code: "NOT_FOUND" })
  }
  return next()
})

export const mcpRouter = router({
  listGrants: mcpGrantProcedure.query(({ ctx }) => listMcpGrants(ctx.user.id)),

  setGrant: mcpGrantProcedure
    .input(setMcpGrantSchema)
    .mutation(async ({ ctx, input: { siteId, access } }) => {
      await validateUserPermissionsForSite({
        siteId,
        userId: ctx.user.id,
        action: "read",
      })
      await setMcpGrant({ userId: ctx.user.id, siteId, access })
      ctx.logger.info({ siteId, access }, "MCP grant updated")
    }),

  setAllGrants: mcpGrantProcedure
    .input(setAllMcpGrantsSchema)
    .mutation(async ({ ctx, input: { access } }) => {
      await setAllMcpGrants({ userId: ctx.user.id, access })
      ctx.logger.info({ access }, "MCP grants updated for all sites")
    }),
})
