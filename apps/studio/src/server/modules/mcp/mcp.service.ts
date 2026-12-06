import type { McpAccess } from "~/schemas/mcp"
import { MCP_ACCESS } from "~/schemas/mcp"

import { db } from "../database"
import { listSitesForUser } from "../site/site.service"

/** Every site the user holds a role on, with the AI access they granted. */
export const listMcpGrants = async (userId: string) => {
  const [sites, grants] = await Promise.all([
    listSitesForUser(userId),
    db
      .selectFrom("McpGrant")
      .where("userId", "=", userId)
      .select(["siteId", "canEdit"])
      .execute(),
  ])
  const canEditBySite = new Map(grants.map((g) => [g.siteId, g.canEdit]))

  return sites.map(({ id, config, role }) => {
    const canEdit = canEditBySite.get(id)
    const access: McpAccess =
      canEdit === undefined
        ? MCP_ACCESS.None
        : canEdit
          ? MCP_ACCESS.Edit
          : MCP_ACCESS.Read
    return { siteId: id, name: config.siteName, role, access }
  })
}

interface SetMcpGrantParams {
  userId: string
  siteId: number
  access: McpAccess
}

export const setMcpGrant = async ({
  userId,
  siteId,
  access,
}: SetMcpGrantParams) => {
  if (access === MCP_ACCESS.None) {
    await db
      .deleteFrom("McpGrant")
      .where("userId", "=", userId)
      .where("siteId", "=", siteId)
      .execute()
    return
  }

  const canEdit = access === MCP_ACCESS.Edit
  await db
    .insertInto("McpGrant")
    .values({ userId, siteId, canEdit })
    .onConflict((oc) =>
      oc
        .columns(["userId", "siteId"])
        .doUpdateSet({ canEdit, grantedAt: new Date() }),
    )
    .execute()
}

/** Applies one access level to every site the user holds a role on. */
export const setAllMcpGrants = async ({
  userId,
  access,
}: Omit<SetMcpGrantParams, "siteId">) => {
  if (access === MCP_ACCESS.None) {
    await db.deleteFrom("McpGrant").where("userId", "=", userId).execute()
    return
  }

  const sites = await listSitesForUser(userId)
  if (sites.length === 0) {
    return
  }

  const canEdit = access === MCP_ACCESS.Edit
  await db
    .insertInto("McpGrant")
    .values(sites.map(({ id }) => ({ userId, siteId: id, canEdit })))
    .onConflict((oc) =>
      oc
        .columns(["userId", "siteId"])
        .doUpdateSet({ canEdit, grantedAt: new Date() }),
    )
    .execute()
}
