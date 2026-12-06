import { TRPCError } from "@trpc/server"
import { auth } from "tests/integration/helpers/auth"
import { resetTables } from "tests/integration/helpers/db"
import { mockGrowthBook } from "tests/integration/helpers/growthbook/mockInstance"
import {
  applyAuthedSession,
  createMockRequest,
} from "tests/integration/helpers/iron-session"
import {
  setupEditorPermissions,
  setupSite,
  setupUser,
} from "tests/integration/helpers/seed"
import { IS_MCP_ENABLED_FEATURE_KEY } from "~/lib/growthbook"
import {
  applyGrowthBookOverride,
  mockFeatureFlags,
} from "~/lib/growthbookOffline"
import { createCallerFactory } from "~/server/trpc"

import type { User } from "../../database"
import { db } from "../../database"
import { mcpRouter } from "../mcp.router"

const createCaller = createCallerFactory(mcpRouter)

describe("mcp.router", async () => {
  let caller: ReturnType<typeof createCaller>
  let user: User
  const session = await applyAuthedSession()

  beforeEach(async () => {
    await resetTables("McpGrant", "ResourcePermission", "Site", "User")
    caller = createCaller(createMockRequest(session))
    user = await setupUser({
      userId: session.userId ?? undefined,
      email: "editor@open.gov.sg",
      isDeleted: false,
    })
    await auth(user)
    applyGrowthBookOverride(mockGrowthBook, IS_MCP_ENABLED_FEATURE_KEY, true)
  })

  afterEach(() => {
    mockGrowthBook.setForcedFeatures(mockFeatureFlags)
    mockGrowthBook.setFeatures({})
  })

  it("is hidden while the feature flag is off", async () => {
    // Arrange
    mockGrowthBook.setForcedFeatures(mockFeatureFlags)

    // Act
    const result = caller.listGrants()

    // Assert
    await expect(result).rejects.toThrow(new TRPCError({ code: "NOT_FOUND" }))
  })

  it("follows the flag's targeting rules on the user's email", async () => {
    // Arrange
    mockGrowthBook.setForcedFeatures(mockFeatureFlags)
    mockGrowthBook.setFeatures({
      [IS_MCP_ENABLED_FEATURE_KEY]: {
        defaultValue: false,
        rules: [{ condition: { email: user.email }, force: true }],
      },
    })

    // Act
    const result = await caller.listGrants()

    // Assert
    expect(result).toEqual([])
  })

  it("lists the user's sites with no access by default", async () => {
    // Arrange
    const { site } = await setupSite()
    await setupEditorPermissions({ userId: user.id, siteId: site.id })

    // Act
    const result = await caller.listGrants()

    // Assert
    expect(result).toEqual([
      expect.objectContaining({ siteId: site.id, access: "none" }),
    ])
  })

  it("grants, changes and revokes access", async () => {
    // Arrange
    const { site } = await setupSite()
    await setupEditorPermissions({ userId: user.id, siteId: site.id })

    // Act
    await caller.setGrant({ siteId: site.id, access: "edit" })
    const afterGrant = await caller.listGrants()
    await caller.setGrant({ siteId: site.id, access: "read" })
    const afterChange = await caller.listGrants()
    await caller.setGrant({ siteId: site.id, access: "none" })

    // Assert
    expect(afterGrant[0]?.access).toBe("edit")
    expect(afterChange[0]?.access).toBe("read")
    const remaining = await db.selectFrom("McpGrant").selectAll().execute()
    expect(remaining).toEqual([])
  })

  it("sets and clears every site the user has a role on", async () => {
    // Arrange
    const { site: first } = await setupSite()
    const { site: second } = await setupSite()
    const { site: other } = await setupSite()
    await setupEditorPermissions({ userId: user.id, siteId: first.id })
    await setupEditorPermissions({ userId: user.id, siteId: second.id })

    // Act
    await caller.setAllGrants({ access: "edit" })
    const afterGrant = await db.selectFrom("McpGrant").selectAll().execute()
    await caller.setAllGrants({ access: "none" })
    const afterClear = await db.selectFrom("McpGrant").selectAll().execute()

    // Assert
    expect(afterGrant.map((g) => [g.siteId, g.canEdit]).sort()).toEqual(
      [
        [first.id, true],
        [second.id, true],
      ].sort(),
    )
    expect(afterGrant.some((g) => g.siteId === other.id)).toBe(false)
    expect(afterClear).toEqual([])
  })

  it("refuses a site the user has no role on", async () => {
    // Arrange
    const { site } = await setupSite()

    // Act
    const result = caller.setGrant({ siteId: site.id, access: "read" })

    // Assert
    await expect(result).rejects.toMatchObject({ code: "FORBIDDEN" })
    const grants = await db.selectFrom("McpGrant").selectAll().execute()
    expect(grants).toEqual([])
  })
})
