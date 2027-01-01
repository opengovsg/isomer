import type { Notification } from "~/schemas/site"
import { TRPCError } from "@trpc/server"
import { pick } from "lodash-es"
import { auth } from "tests/integration/helpers/auth"
import { resetTables } from "tests/integration/helpers/db"
import {
  applyAuthedSession,
  applySession,
  createMockRequest,
} from "tests/integration/helpers/iron-session"
import {
  setupAdminPermissions,
  setupEditorPermissions,
  setupIsomerAdmin,
  setupPageResource,
  setupPublisherPermissions,
  setupSite,
  setupUser,
} from "tests/integration/helpers/seed"
import * as searchSgService from "~/server/modules/searchsg/searchsg.service"
import { createCallerFactory } from "~/server/trpc"
import { IsomerAdminRole, RoleType } from "~prisma/generated/generatedEnums"

import type { User } from "../../database"
import * as awsUtils from "../../aws/utils"
import {
  AuditLogEvent,
  db,
  jsonb,
  ResourceState,
  ResourceType,
} from "../../database"
import { getResourcePermission } from "../../permissions/permissions.service"
import { FOOTER, NAVBAR_CONTENT } from "../constants"
import { siteRouter } from "../site.router"

// Mock env to set production environment for SearchSG tests
vi.mock("~/env.mjs", async () => {
  // Import the real module first to get all default values
  const actual = await vi.importActual("~/env.mjs")
  return {
    env: {
      ...(actual as { env: Record<string, unknown> }).env,
      NEXT_PUBLIC_APP_ENV: "production",
    },
  }
})

const createCaller = createCallerFactory(siteRouter)

const MOCK_SITE_NAME = "isobad"
const MOCK_LOGO_URL = "https://isobad.com/logo.png"
const MOCK_SEARCHSG_CLIENT_ID = "550e8400-e29b-41d4-a716-446655440000"
// A UUID belonging to a different site's SearchSG project. It has to satisfy
// `isValidSearchSGClientId` (RFC 4122, so version 4 and variant 8 here), because
// clearing that check is what lets a tampered clientId reach the SearchSG API.
const MOCK_OTHER_SITE_SEARCHSG_CLIENT_ID =
  "11111111-2222-4333-8444-555555555555"
const MOCK_EGAZETTE_ALGOLIA_SEARCH = {
  type: "egazette-algolia",
  appId: "MOCK_APP_ID",
  searchApiKey: "mock-search-only-key",
  indexName: "egazette",
  categories: [
    { value: "notices", displayLabel: "Notices" },
    { value: "acts", displayLabel: "Acts" },
  ],
} as const
const MOCK_ISOMER_THEME = {
  colors: {
    brand: {
      canvas: {
        default: "#123c5d",
        alt: "#456789",
        backdrop: "#abcdef",
        inverse: "#fedcba",
      },
      interaction: {
        default: "#123456",
        hover: "#654321",
        pressed: "#abcdef",
      },
    },
  },
}
const MOCK_BLACK_THEME = {
  colors: {
    brand: {
      canvas: {
        default: "#000000",
        alt: "#000000",
        backdrop: "#000000",
        inverse: "#000000",
      },
      interaction: {
        default: "#000000",
        hover: "#000000",
        pressed: "#000000",
      },
    },
  },
}

const generateNotification = ({
  title,
  content,
}: {
  title: string
  content?: string
}) => {
  const baseNotification = {
    notification: {
      title,
    },
  }

  if (!content) return baseNotification satisfies Notification

  return {
    notification: {
      ...baseNotification.notification,
      content: {
        type: "prose",
        content: [
          {
            content: [
              {
                type: "text",
                text: content,
              },
            ],
            type: "paragraph",
            attrs: {
              dir: "ltr",
            },
          },
        ],
      },
    },
  } satisfies Notification
}

describe("site.router", async () => {
  let caller: ReturnType<typeof createCaller>
  const session = await applyAuthedSession()
  let user: User

  beforeAll(() => {
    caller = createCaller(createMockRequest(session))
  })

  beforeEach(async () => {
    await resetTables("Site", "ResourcePermission", "IsomerAdmin", "User")
    user = await setupUser({
      userId: session.userId,
      email: "test@mock.com",
    })
    await auth(user)
    // Re-create the caller after resetTables to ensure a clean state
    caller = createCaller(createMockRequest(session))
  })

  describe("list", () => {
    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.list()

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should return an empty array if there are no sites in the database", async () => {
      // Act
      const result = await caller.list()

      // Assert
      expect(result).toEqual([])
    })

    it("should include the Site if the user has any role permission for the site", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.list()

      // Assert
      expect(result).toEqual([
        {
          id: site.id,
          config: site.config,
          role: RoleType.Editor,
        },
      ])
    })

    it("should only include sites that the user has any role permission for", async () => {
      // Arrange
      const { site: site1 } = await setupSite()
      const { site: _site2 } = await setupSite()
      await setupEditorPermissions({
        userId: session.userId,
        siteId: site1.id,
      })

      // Act
      const result = await caller.list()

      // Assert
      expect(result).toEqual([
        {
          id: site1.id,
          config: site1.config,
          role: RoleType.Editor,
        },
      ])
    })

    it("should return an empty array if the user does not have any role for the site", async () => {
      // Arrange
      const _ = await setupSite()

      // Act
      const result = await caller.list()

      // Assert
      expect(result).toEqual([])
    })

    it("should only return sites if the permissions are not deleted for the site", async () => {
      const { site: site1 } = await setupSite()
      const { site: site2 } = await setupSite()
      await setupEditorPermissions({
        userId: session.userId,
        siteId: site1.id,
        isDeleted: true,
      })
      await setupEditorPermissions({
        userId: session.userId,
        siteId: site2.id,
      })

      // Act
      const result = await caller.list()

      // Assert
      expect(result).toEqual([
        {
          id: site2.id,
          config: site2.config,
          role: RoleType.Editor,
        },
      ])
    })

    it("should return all sites if the user is an active Isomer admin", async () => {
      // Arrange
      const { site: site1 } = await setupSite()
      const { site: site2 } = await setupSite()
      await setupIsomerAdmin({
        userId: session.userId!,
        role: IsomerAdminRole.Core,
      })

      // Act
      const result = await caller.list()

      // Assert
      expect(result).toEqual(
        [site1, site2]
          .sort((a, b) => a.id - b.id)
          .map((site) => ({
            id: site.id,
            config: site.config,
            role: RoleType.Admin,
          })),
      )
    })

    it("should return the Admin role even if the user also has an explicit lower role on the site", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({
        userId: session.userId,
        siteId: site.id,
      })
      await setupIsomerAdmin({
        userId: session.userId!,
        role: IsomerAdminRole.Core,
      })

      // Act
      const result = await caller.list()

      // Assert
      expect(result).toEqual([
        {
          id: site.id,
          config: site.config,
          role: RoleType.Admin,
        },
      ])
    })
  })

  describe("listExpired", () => {
    const insertPermissionDeleteAudit = async ({
      actorUserId,
      permissionId,
      reason,
      siteId,
      subjectUserId,
    }: {
      actorUserId: string
      permissionId: string | bigint | number
      reason?: string
      siteId: number
      subjectUserId: string
    }) => {
      await db
        .insertInto("AuditLog")
        .values({
          eventType: AuditLogEvent.PermissionDelete,
          userId: actorUserId,
          siteId,
          delta: jsonb({
            before: { id: String(permissionId), userId: subjectUserId },
            after: { id: String(permissionId), userId: subjectUserId },
          }) as never,
          metadata: jsonb(reason ? { reason } : {}),
        })
        .execute()
    }

    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.listExpired()

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should return an empty array when the user has no expired site access", async () => {
      // Act
      const result = await caller.listExpired()

      // Assert
      expect(result).toEqual([])
    })

    it("should return a site removed for inactivity with current site admin emails", async () => {
      // Arrange
      const { site } = await setupSite()
      const removed = await setupEditorPermissions({
        userId: user.id,
        siteId: site.id,
        isDeleted: true,
      })
      await insertPermissionDeleteAudit({
        actorUserId: user.id,
        permissionId: removed.id,
        reason: "inactivity",
        siteId: site.id,
        subjectUserId: user.id,
      })

      const adminA = await setupUser({ email: "zebra.admin@agency.gov.sg" })
      const adminB = await setupUser({ email: "alpha.admin@agency.gov.sg" })
      await setupAdminPermissions({ userId: adminA.id, siteId: site.id })
      await setupAdminPermissions({ userId: adminB.id, siteId: site.id })

      const editor = await setupUser({ email: "editor@agency.gov.sg" })
      await setupEditorPermissions({ userId: editor.id, siteId: site.id })

      const isomerAdmin = await setupUser({ email: "ops@isomer.gov.sg" })
      await setupAdminPermissions({ userId: isomerAdmin.id, siteId: site.id })
      await setupIsomerAdmin({ userId: isomerAdmin.id })

      const removedAdmin = await setupUser({
        email: "former.admin@agency.gov.sg",
      })
      await setupAdminPermissions({
        userId: removedAdmin.id,
        siteId: site.id,
        isDeleted: true,
      })

      // Act
      const result = await caller.listExpired()

      // Assert
      expect(result).toEqual([
        {
          id: site.id,
          config: {
            siteName: site.config.siteName,
            logoUrl: site.config.logoUrl ?? "",
          },
          adminEmails: [
            "alpha.admin@agency.gov.sg",
            "zebra.admin@agency.gov.sg",
          ],
        },
      ])
    })

    it("should not return sensitive site configuration fields", async () => {
      // Arrange
      const { site } = await setupSite()
      const secretSearchApiKey = "listExpired-must-not-leak-search-key"
      await db
        .updateTable("Site")
        .set({
          config: jsonb({
            theme: "isomer-next",
            logoUrl: "/logo.png",
            siteName: site.config.siteName,
            isGovernment: true,
            url: "https://www.example.gov.sg",
            search: {
              searchApiKey: secretSearchApiKey,
              appId: "algolia-app",
              indexName: "site-index",
            },
          }) as never,
        })
        .where("id", "=", site.id)
        .execute()

      const removed = await setupEditorPermissions({
        userId: user.id,
        siteId: site.id,
        isDeleted: true,
      })
      await insertPermissionDeleteAudit({
        actorUserId: user.id,
        permissionId: removed.id,
        reason: "inactivity",
        siteId: site.id,
        subjectUserId: user.id,
      })

      // Act
      const result = await caller.listExpired()

      // Assert
      expect(result).toEqual([
        {
          id: site.id,
          config: {
            siteName: site.config.siteName,
            logoUrl: "/logo.png",
          },
          adminEmails: [],
        },
      ])
      expect(result[0]?.config).not.toHaveProperty("search")
      expect(JSON.stringify(result)).not.toContain(secretSearchApiKey)
    })

    it("should not return a site the user still has access to", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await caller.listExpired()

      // Assert
      expect(result).toEqual([])
    })

    it("should not return a site whose permission was removed without an inactivity audit", async () => {
      // Arrange
      const { site } = await setupSite()
      const removed = await setupEditorPermissions({
        userId: user.id,
        siteId: site.id,
        isDeleted: true,
      })
      await insertPermissionDeleteAudit({
        actorUserId: user.id,
        permissionId: removed.id,
        reason: "manual",
        siteId: site.id,
        subjectUserId: user.id,
      })

      // Act
      const result = await caller.listExpired()

      // Assert
      expect(result).toEqual([])
    })

    it("should not return a site when a later removal was not for inactivity", async () => {
      // Arrange
      const { site } = await setupSite()
      const removedForInactivity = await setupEditorPermissions({
        userId: user.id,
        siteId: site.id,
        isDeleted: true,
      })
      await insertPermissionDeleteAudit({
        actorUserId: user.id,
        permissionId: removedForInactivity.id,
        reason: "inactivity",
        siteId: site.id,
        subjectUserId: user.id,
      })
      const removedManually = await setupEditorPermissions({
        userId: user.id,
        siteId: site.id,
        isDeleted: true,
        useCurrentTime: true,
      })
      await insertPermissionDeleteAudit({
        actorUserId: user.id,
        permissionId: removedManually.id,
        reason: "manual",
        siteId: site.id,
        subjectUserId: user.id,
      })

      // Act
      const result = await caller.listExpired()

      // Assert
      expect(result).toEqual([])
    })

    it("should not return a site after the user is granted access again", async () => {
      // Arrange
      const { site } = await setupSite()
      const removed = await setupEditorPermissions({
        userId: user.id,
        siteId: site.id,
        isDeleted: true,
      })
      await insertPermissionDeleteAudit({
        actorUserId: user.id,
        permissionId: removed.id,
        reason: "inactivity",
        siteId: site.id,
        subjectUserId: user.id,
      })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await caller.listExpired()

      // Assert
      expect(result).toEqual([])
    })

    it("should return an empty array for an active Isomer admin", async () => {
      // Arrange
      const { site } = await setupSite()
      const removed = await setupEditorPermissions({
        userId: user.id,
        siteId: site.id,
        isDeleted: true,
      })
      await insertPermissionDeleteAudit({
        actorUserId: user.id,
        permissionId: removed.id,
        reason: "inactivity",
        siteId: site.id,
        subjectUserId: user.id,
      })
      await setupIsomerAdmin({ userId: user.id })

      // Act
      const result = await caller.listExpired()

      // Assert
      expect(result).toEqual([])
    })

    it("should return an empty admin list when the site has no remaining site admins", async () => {
      // Arrange
      const { site } = await setupSite()
      const removed = await setupAdminPermissions({
        userId: user.id,
        siteId: site.id,
        isDeleted: true,
      })
      await insertPermissionDeleteAudit({
        actorUserId: user.id,
        permissionId: removed.id,
        reason: "inactivity",
        siteId: site.id,
        subjectUserId: user.id,
      })

      // Act
      const result = await caller.listExpired()

      // Assert
      expect(result).toEqual([
        {
          id: site.id,
          config: {
            siteName: site.config.siteName,
            logoUrl: site.config.logoUrl ?? "",
          },
          adminEmails: [],
        },
      ])
    })

    it("should not return another user's expired site", async () => {
      // Arrange
      const { site } = await setupSite()
      const otherUser = await setupUser({ email: "other@agency.gov.sg" })
      const removed = await setupEditorPermissions({
        userId: otherUser.id,
        siteId: site.id,
        isDeleted: true,
      })
      await insertPermissionDeleteAudit({
        actorUserId: user.id,
        permissionId: removed.id,
        reason: "inactivity",
        siteId: site.id,
        subjectUserId: otherUser.id,
      })

      // Act
      const result = await caller.listExpired()

      // Assert
      expect(result).toEqual([])
    })
  })

  describe("listAllSites", () => {
    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.listAllSites()

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should throw 403 if user is not an Isomer Core Admin", async () => {
      // Arrange
      // user has no IsomerAdmin entry — should be rejected

      // Act
      const result = caller.listAllSites()

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should return all sites if user is an Isomer Core Admin", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupIsomerAdmin({
        userId: session.userId!,
        role: IsomerAdminRole.Core,
      })

      // Act
      const result = await caller.listAllSites()

      // Assert
      expect(result).toEqual([pick(site, ["id", "config", "codeBuildId"])])
    })
  })

  describe("getSiteName", () => {
    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.getSiteName({ siteId: 1 })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should return the site name", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.getSiteName({ siteId: site.id })

      // Assert
      expect(result).toEqual({ name: site.name })
    })

    it("should throw 403 if user does not have read access to the site", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = caller.getSiteName({ siteId: site.id })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })
  })

  describe("getConfig", () => {
    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.getConfig({ id: 1 })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should throw 403 if user does not have read access to the site", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = caller.getConfig({ id: site.id })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should return the site config", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.getConfig({ id: site.id })

      // Assert
      expect(result).toEqual(site.config)
    })
  })

  describe("updateSiteConfig", () => {
    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.updateSiteConfig({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        siteId: 1,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })
    it("should throw 403 if the user does not have write access to the site", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = caller.updateSiteConfig({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        siteId: site.id,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })
    it("should throw 403 if the user has publisher access to the site", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupPublisherPermissions({
        userId: session.userId,
        siteId: site.id,
      })
      // Act
      const result = caller.updateSiteConfig({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        siteId: site.id,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it.each(["", " ", "\t", "\n", " \t\n "])(
      "should reject empty or whitespace-only siteName",
      async (siteName) => {
        // Arrange
        const { site } = await setupSite()
        await setupAdminPermissions({
          userId: session.userId,
          siteId: site.id,
        })

        // Act
        const result = caller.updateSiteConfig({
          siteName,
          logoUrl: MOCK_LOGO_URL,
          url: "https://www.isomer.gov.sg",
          theme: "isomer-next",
          siteId: site.id,
        })

        // Assert
        await expect(result).rejects.toMatchObject({
          code: "BAD_REQUEST",
          message: expect.stringContaining("Site name is required"),
        })
      },
    )

    it("should update the site config if the user is a site admin", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.updateSiteConfig({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        siteId: site.id,
      })

      // Assert
      expect(result).toEqual({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
      })

      // Verify Site.name column is also updated
      const updatedSite = await db
        .selectFrom("Site")
        .where("id", "=", site.id)
        .select("name")
        .executeTakeFirstOrThrow()
      expect(updatedSite.name).toEqual(MOCK_SITE_NAME)
    })
    it("should normalize an AskGov URL when updating the site config", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.updateSiteConfig({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        siteId: site.id,
        askgov: {
          "data-agency":
            "https://www.ask.gov.sg/mha/questions/question-id?from=widget",
        },
      })

      // Assert
      expect(result.askgov).toEqual({ "data-agency": "mha" })
    })
    it("should generate an audit log entry", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      await caller.updateSiteConfig({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        siteId: site.id,
      })

      // Assert
      await assertAuditLog(session.userId)
    })
    it("should update searchsg if the update went through", async () => {
      // Arrange
      const mockSearch = {
        search: {
          type: "searchSG",
          clientId: MOCK_SEARCHSG_CLIENT_ID,
        },
      } as const
      const searchSpy = vi.spyOn(searchSgService, "updateSearchSGConfig")
      const { site } = await setupSite()
      await db
        .updateTable("Site")
        .set({
          config: {
            ...site.config,
            ...mockSearch,
          },
        })
        .execute()

      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.updateSiteConfig({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        siteId: site.id,
        ...mockSearch,
      })

      // Assert
      expect(searchSpy).toHaveBeenCalledWith(
        {
          name: MOCK_SITE_NAME,
          _kind: "name",
        },
        mockSearch.search.clientId,
        result.url,
      )
      expect(result).toEqual({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        ...mockSearch,
      })
    })
    it("should not allow a site admin to change the searchSG clientId", async () => {
      // Arrange
      const existingClientId = MOCK_SEARCHSG_CLIENT_ID
      const { site } = await setupSite()
      await db
        .updateTable("Site")
        .set({
          config: {
            ...site.config,
            search: { type: "searchSG", clientId: existingClientId },
          },
        })
        .where("id", "=", site.id)
        .execute()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act - submit with a different clientId
      const result = await caller.updateSiteConfig({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        siteId: site.id,
        search: { type: "searchSG", clientId: "../../other-client-id" },
      })

      // Assert - the stored clientId should be the original DB value
      expect(result.search).toEqual({
        type: "searchSG",
        clientId: existingClientId,
      })
    })
    it("should call updateSearchSGConfig with the DB clientId, not the user-supplied one", async () => {
      // Arrange
      const existingClientId = MOCK_SEARCHSG_CLIENT_ID
      const searchSpy = vi.spyOn(searchSgService, "updateSearchSGConfig")
      const { site } = await setupSite()
      await db
        .updateTable("Site")
        .set({
          config: {
            ...site.config,
            search: { type: "searchSG", clientId: existingClientId },
          },
        })
        .where("id", "=", site.id)
        .execute()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act - submit with a different clientId and changed siteName to trigger searchsg update
      const result = await caller.updateSiteConfig({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        siteId: site.id,
        search: { type: "searchSG", clientId: "../../other-client-id" },
      })

      // Assert - updateSearchSGConfig is called with the preserved DB clientId
      expect(searchSpy).toHaveBeenCalledWith(
        { name: MOCK_SITE_NAME, _kind: "name" },
        existingClientId,
        result.url,
      )
    })
    it("uses clientId fixtures that pass the SearchSG format check", () => {
      // Guards the premise of the tampering tests below: a malformed clientId
      // is rejected downstream anyway, so the fixtures have to be well-formed
      // for those tests to cover the case that actually reaches SearchSG.
      expect(
        searchSgService.isValidSearchSGClientId(MOCK_SEARCHSG_CLIENT_ID),
      ).toBe(true)
      expect(
        searchSgService.isValidSearchSGClientId(
          MOCK_OTHER_SITE_SEARCHSG_CLIENT_ID,
        ),
      ).toBe(true)
    })
    it("should not allow a site admin to enable searchSG with a supplied clientId", async () => {
      // Arrange - no search integration, so there is no clientId in the DB to
      // fall back on. The clientId is a valid UUID belonging to another site.
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = caller.updateSiteConfig({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        siteId: site.id,
        search: {
          type: "searchSG",
          clientId: MOCK_OTHER_SITE_SEARCHSG_CLIENT_ID,
        },
      })

      // Assert
      await expect(result).rejects.toThrowError(
        new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Cannot enable the SearchSG search integration. Contact Isomer Support to set it up.",
        }),
      )
    })
    it("should not allow a site admin to switch search to egazette-algolia", async () => {
      // Arrange - site is not on egazette-algolia
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act - attempt to introduce egazette-algolia (admin-managed) credentials
      const result = caller.updateSiteConfig({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        siteId: site.id,
        search: MOCK_EGAZETTE_ALGOLIA_SEARCH,
      })

      // Assert
      await expect(result).rejects.toThrowError(
        new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Cannot change the eGazette Algolia search integration. Contact Isomer Support to update it.",
        }),
      )
    })
    it("should not allow a site admin to switch search away from egazette-algolia", async () => {
      // Arrange - site is already on egazette-algolia
      const { site } = await setupSite()
      await db
        .updateTable("Site")
        .set({
          config: {
            ...site.config,
            search: MOCK_EGAZETTE_ALGOLIA_SEARCH,
          },
        })
        .where("id", "=", site.id)
        .execute()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act - attempt to downgrade to localSearch
      const result = caller.updateSiteConfig({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        siteId: site.id,
        search: { type: "localSearch", searchUrl: "/search" },
      })

      // Assert
      await expect(result).rejects.toThrowError(
        new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Cannot change the eGazette Algolia search integration. Contact Isomer Support to update it.",
        }),
      )
    })
    it("should preserve the egazette-algolia config from DB and ignore tampered credentials", async () => {
      // Arrange - site is already on egazette-algolia
      const { site } = await setupSite()
      await db
        .updateTable("Site")
        .set({
          config: {
            ...site.config,
            search: MOCK_EGAZETTE_ALGOLIA_SEARCH,
          },
        })
        .where("id", "=", site.id)
        .execute()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act - submit egazette-algolia with tampered credentials
      const result = await caller.updateSiteConfig({
        siteName: MOCK_SITE_NAME,
        logoUrl: MOCK_LOGO_URL,
        url: "https://www.isomer.gov.sg",
        theme: "isomer-next",
        siteId: site.id,
        search: {
          ...MOCK_EGAZETTE_ALGOLIA_SEARCH,
          appId: "attacker-app-id",
          searchApiKey: "attacker-key",
          indexName: "attacker-index",
        },
      })

      // Assert - the stored search config is the original DB value
      expect(result.search).toEqual(MOCK_EGAZETTE_ALGOLIA_SEARCH)
    })
  })

  describe("updateSiteIntegrations", () => {
    const MOCK_INTEGRATION_DATA = {
      siteName: MOCK_SITE_NAME,
      logoUrl: MOCK_LOGO_URL,
      theme: "isomer-next",
      url: "https://www.isomer.gov.sg",
    } as const

    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.updateSiteIntegrations({
        siteId: 1,
        data: MOCK_INTEGRATION_DATA,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })
    it("should throw 403 if the user does not have write access to the site", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = caller.updateSiteIntegrations({
        siteId: site.id,
        data: MOCK_INTEGRATION_DATA,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })
    it("should throw 403 if the user has publisher access to the site", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupPublisherPermissions({
        userId: session.userId,
        siteId: site.id,
      })
      // Act
      const result = caller.updateSiteIntegrations({
        siteId: site.id,
        data: MOCK_INTEGRATION_DATA,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })
    it("should update the site integrations if the user is a site admin", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.updateSiteIntegrations({
        data: MOCK_INTEGRATION_DATA,
        siteId: site.id,
      })

      // Assert
      expect(result.config).toEqual(MOCK_INTEGRATION_DATA)
    })
    it.each([
      {
        input: "http://ask.gov.sg/mom/?topic=employment#contact",
        expected: "mom",
        description: "URL",
      },
      {
        input: "www.ask.gov.sg/help/questions/question-id",
        expected: "help",
        description: "scheme-less URL",
      },
      { input: "mha", expected: "mha", description: "ID" },
    ])(
      "should store an AskGov $description as the agency ID when updating site integrations",
      async ({ input, expected }) => {
        // Arrange
        const { site } = await setupSite()
        await setupAdminPermissions({
          userId: session.userId,
          siteId: site.id,
        })

        // Act
        const result = await caller.updateSiteIntegrations({
          data: {
            ...MOCK_INTEGRATION_DATA,
            askgov: { "data-agency": input },
          },
          siteId: site.id,
        })

        // Assert
        expect(result.config.askgov).toEqual({ "data-agency": expected })
      },
    )
    it("should generate an audit log entry", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      await caller.updateSiteIntegrations({
        siteId: site.id,
        data: MOCK_INTEGRATION_DATA,
      })

      // Assert
      await assertAuditLog(session.userId)
    })

    it("should preserve extra properties that are submitted in `data`", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.updateSiteIntegrations({
        siteId: site.id,
        data: {
          ...MOCK_INTEGRATION_DATA,
          fake: "fake",
        } as unknown as typeof MOCK_INTEGRATION_DATA,
      })

      // Assert
      expect(result.config).toEqual({ ...MOCK_INTEGRATION_DATA, fake: "fake" })
    })

    it("should reject an invalid siteGtmId", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = caller.updateSiteIntegrations({
        siteId: site.id,
        data: {
          ...MOCK_INTEGRATION_DATA,
          siteGtmId: "');alert(document.cookie);//",
        },
      })

      // Assert
      await expect(result).rejects.toMatchObject({ code: "BAD_REQUEST" })
    })

    it("should not allow a site admin to change the searchSG clientId", async () => {
      // Arrange
      const { site } = await setupSite()
      await db
        .updateTable("Site")
        .set({
          config: {
            ...site.config,
            search: { type: "searchSG", clientId: MOCK_SEARCHSG_CLIENT_ID },
          },
        })
        .where("id", "=", site.id)
        .execute()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act - submit another site's clientId
      const result = await caller.updateSiteIntegrations({
        siteId: site.id,
        data: {
          ...MOCK_INTEGRATION_DATA,
          search: {
            type: "searchSG",
            clientId: MOCK_OTHER_SITE_SEARCHSG_CLIENT_ID,
          },
        },
      })

      // Assert - the stored clientId should be the original DB value
      expect(result.config.search).toEqual({
        type: "searchSG",
        clientId: MOCK_SEARCHSG_CLIENT_ID,
      })
    })
    it("should not allow a site admin to enable searchSG with a supplied clientId", async () => {
      // Arrange - no search integration, so there is no clientId in the DB
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = caller.updateSiteIntegrations({
        siteId: site.id,
        data: {
          ...MOCK_INTEGRATION_DATA,
          search: {
            type: "searchSG",
            clientId: MOCK_OTHER_SITE_SEARCHSG_CLIENT_ID,
          },
        },
      })

      // Assert
      await expect(result).rejects.toThrowError(
        new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Cannot enable the SearchSG search integration. Contact Isomer Support to set it up.",
        }),
      )
    })
    it("should throw 400 if downgrading search integration from searchSG to localSearch", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })
      // Set the site config to have searchSG integration
      await db
        .updateTable("Site")
        .set({
          config: jsonb({
            ...MOCK_INTEGRATION_DATA,
            search: { type: "searchSG", clientId: "mock-client-id" },
          }),
        })
        .where("id", "=", site.id)
        .execute()

      // Act
      const result = caller.updateSiteIntegrations({
        siteId: site.id,
        data: {
          ...MOCK_INTEGRATION_DATA,
          search: { type: "localSearch", searchUrl: "/search" },
        },
      })

      // Assert
      await expect(result).rejects.toThrowError(
        new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Cannot downgrade search integration from SearchSG to local search",
        }),
      )
    })

    it("should throw 400 if localSearch searchUrl is not a relative path", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act — searchUrl must match pattern "^/" (enforced by LocalSearchSchema);
      // an absolute URL would enable open redirect via the form action.
      const result = caller.updateSiteIntegrations({
        siteId: site.id,
        data: {
          ...MOCK_INTEGRATION_DATA,
          search: {
            type: "localSearch",
            searchUrl: "https://attacker.com",
          },
        },
      })

      // Assert — validation is enforced by LocalSearchSchema's pattern "^/" via AJV;
      // tRPC surfaces this as a Zod custom validation failure, not a plain TRPCError.
      await expect(result).rejects.toThrow("Invalid integration settings")
    })

    it("should throw 400 if switching search integration to egazette-algolia", async () => {
      // Arrange - site is not on egazette-algolia
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act - attempt to introduce egazette-algolia (admin-managed) credentials
      const result = caller.updateSiteIntegrations({
        siteId: site.id,
        data: {
          ...MOCK_INTEGRATION_DATA,
          search: MOCK_EGAZETTE_ALGOLIA_SEARCH,
        },
      })

      // Assert
      await expect(result).rejects.toThrowError(
        new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Cannot change the eGazette Algolia search integration. Contact Isomer Support to update it.",
        }),
      )
    })

    it("should throw 400 if switching search integration away from egazette-algolia", async () => {
      // Arrange - site is already on egazette-algolia
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })
      await db
        .updateTable("Site")
        .set({
          config: jsonb({
            ...MOCK_INTEGRATION_DATA,
            search: MOCK_EGAZETTE_ALGOLIA_SEARCH,
          }),
        })
        .where("id", "=", site.id)
        .execute()

      // Act - attempt to downgrade to localSearch
      const result = caller.updateSiteIntegrations({
        siteId: site.id,
        data: {
          ...MOCK_INTEGRATION_DATA,
          search: { type: "localSearch", searchUrl: "/search" },
        },
      })

      // Assert
      await expect(result).rejects.toThrowError(
        new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Cannot change the eGazette Algolia search integration. Contact Isomer Support to update it.",
        }),
      )
    })

    it("should preserve the egazette-algolia config from DB and ignore tampered credentials", async () => {
      // Arrange - site is already on egazette-algolia
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })
      await db
        .updateTable("Site")
        .set({
          config: jsonb({
            ...MOCK_INTEGRATION_DATA,
            search: MOCK_EGAZETTE_ALGOLIA_SEARCH,
          }),
        })
        .where("id", "=", site.id)
        .execute()

      // Act - submit egazette-algolia with tampered credentials
      const result = await caller.updateSiteIntegrations({
        siteId: site.id,
        data: {
          ...MOCK_INTEGRATION_DATA,
          search: {
            ...MOCK_EGAZETTE_ALGOLIA_SEARCH,
            appId: "attacker-app-id",
            searchApiKey: "attacker-key",
            indexName: "attacker-index",
          },
        },
      })

      // Assert - the stored search config is the original DB value
      expect(result.config.search).toEqual(MOCK_EGAZETTE_ALGOLIA_SEARCH)
    })
  })

  describe("setTheme", () => {
    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.setTheme({
        theme: MOCK_ISOMER_THEME,
        siteId: 1,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })
    it("should throw 403 if the user does not have write access to the site", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = caller.setTheme({
        theme: MOCK_ISOMER_THEME,
        siteId: site.id,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })
    it("should throw 403 if the user only has publisher access", async () => {
      // Arrange
      const { site } = await setupSite()
      await db
        .updateTable("Site")
        .set({ theme: jsonb(MOCK_BLACK_THEME) })
        .where("id", "=", site.id)
        .execute()

      await setupPublisherPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = caller.setTheme({
        theme: MOCK_ISOMER_THEME,
        siteId: site.id,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })
    it("should throw 404 if the theme for the site could not be found", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = caller.setTheme({
        theme: MOCK_ISOMER_THEME,
        siteId: site.id,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "The theme for the site could not be found.",
        }),
      )
    })
    it("should update the site theme if the user is a site admin", async () => {
      // Arrange
      const { site } = await setupSite()
      await db
        .updateTable("Site")
        .set({ theme: jsonb(MOCK_BLACK_THEME) })
        .where("id", "=", site.id)
        .execute()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.setTheme({
        theme: MOCK_ISOMER_THEME,
        siteId: site.id,
      })

      // Assert
      expect(result).toMatchObject({
        theme: MOCK_ISOMER_THEME,
      })
    })
    it("should update searchsg if the user is a site admin", async () => {
      // Arrange
      const mockSearchSg = {
        search: { type: "searchSG", clientId: MOCK_SEARCHSG_CLIENT_ID },
      } as const
      const { site } = await setupSite()
      const spy = vi.spyOn(searchSgService, "updateSearchSGConfig")
      await db
        .updateTable("Site")
        .set({
          theme: jsonb(MOCK_BLACK_THEME),
          config: {
            ...site.config,
            ...mockSearchSg,
          },
        })
        .where("id", "=", site.id)
        .execute()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.setTheme({
        theme: MOCK_ISOMER_THEME,
        siteId: site.id,
      })

      // Assert
      expect(result).toMatchObject({
        theme: MOCK_ISOMER_THEME,
      })
      expect(spy).toHaveBeenCalledWith(
        {
          _kind: "colour",
          colour: MOCK_ISOMER_THEME.colors.brand.canvas.inverse,
        },
        mockSearchSg.search.clientId,
        site.config.url,
      )
    })
    it("should generate an audit log entry", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })
      await db
        .updateTable("Site")
        .set({ theme: jsonb(MOCK_BLACK_THEME) })
        .where("id", "=", site.id)
        .execute()

      // Act
      await caller.setTheme({
        theme: MOCK_ISOMER_THEME,
        siteId: site.id,
      })

      // Assert
      await assertAuditLog(session.userId)
    })
  })
  describe("getTheme", () => {
    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.getTheme({ id: 1 })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should throw 403 if user does not have read access to the site", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = caller.getTheme({ id: site.id })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should return the site theme", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.getTheme({ id: site.id })

      // Assert
      expect(result).toEqual(site.theme)
    })
  })

  describe("getFooter", () => {
    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.getFooter({ id: 1 })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should throw 403 if user does not have read access to the site", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = caller.getFooter({ id: site.id })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should return the site footer", async () => {
      // Arrange
      const { site, footer } = await setupSite()
      await setupEditorPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.getFooter({ id: site.id })

      // Assert
      expect(result).toEqual({
        id: footer.id,
        content: footer.content,
        siteId: site.id,
      })
    })
  })

  describe("setFooter", () => {
    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))
      const footerContent = JSON.stringify({ foo: "bar" })

      // Act
      const result = unauthedCaller.setFooter({
        siteId: 1,
        footer: footerContent,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
      await expect(db.selectFrom("AuditLog").execute()).resolves.toHaveLength(0)
    })

    it("should throw 403 if user does not have write access to the site", async () => {
      // Arrange
      const { site } = await setupSite()
      const footerContent = JSON.stringify({ foo: "bar" })

      // Act
      const result = caller.setFooter({
        siteId: site.id,
        footer: footerContent,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
      await expect(db.selectFrom("AuditLog").execute()).resolves.toHaveLength(0)
    })

    it('should throw 403 if user has only "publisher" access to the site', async () => {
      // Arrange
      const { site } = await setupSite()
      const footerContent = JSON.stringify({ foo: "bar" })
      await setupPublisherPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = caller.setFooter({
        siteId: site.id,
        footer: footerContent,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
      await expect(db.selectFrom("AuditLog").execute()).resolves.toHaveLength(0)
    })

    it("should set the site footer successfully", async () => {
      // Arrange
      const { site } = await setupSite()
      const footerContent = { foo: "bar" }
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      await caller.setFooter({
        siteId: site.id,
        footer: JSON.stringify(footerContent),
      })

      // Assert
      const newFooter = await db
        .selectFrom("Footer")
        .where("siteId", "=", site.id)
        .selectAll()
        .executeTakeFirstOrThrow()
      expect(newFooter.content).toEqual(footerContent)
      const auditLog = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLog).toHaveLength(2)
      expect(
        auditLog.some(({ eventType }) => {
          return eventType === AuditLogEvent.FooterUpdate
        }),
      ).toEqual(true)
      expect(
        auditLog.some(({ eventType }) => {
          return eventType === AuditLogEvent.Publish
        }),
      ).toEqual(true)
      expect(
        auditLog.every(({ userId }) => {
          return userId === session.userId
        }),
      ).toEqual(true)
    })
  })

  describe("getNavbar", () => {
    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.getNavbar({ id: 1 })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should throw 403 if user does not have read access to the site", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = caller.getNavbar({ id: site.id })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should return the site navbar", async () => {
      // Arrange
      const { site, navbar } = await setupSite()
      await setupEditorPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.getNavbar({ id: site.id })

      // Assert
      expect(result).toEqual({
        id: navbar.id,
        content: navbar.content,
        siteId: site.id,
      })
    })
  })

  describe("setNavbar", () => {
    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))
      const navbarContent = JSON.stringify({ foo: "bar" })

      // Act
      const result = unauthedCaller.setNavbar({
        siteId: 1,
        navbar: navbarContent,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
      await expect(db.selectFrom("AuditLog").execute()).resolves.toHaveLength(0)
    })

    it("should throw 403 if user does not have write access to the site", async () => {
      // Arrange
      const { site } = await setupSite()
      const navbarContent = JSON.stringify({ foo: "bar" })

      // Act
      const result = caller.setNavbar({
        siteId: site.id,
        navbar: navbarContent,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
      await expect(db.selectFrom("AuditLog").execute()).resolves.toHaveLength(0)
    })

    it('should throw 403 if user has only "publisher" access to the site', async () => {
      // Arrange
      const { site } = await setupSite()
      const navbarContent = JSON.stringify({ foo: "bar" })
      await setupPublisherPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = caller.setNavbar({
        siteId: site.id,
        navbar: navbarContent,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
      await expect(db.selectFrom("AuditLog").execute()).resolves.toHaveLength(0)
    })

    it("should set the site navbar successfully", async () => {
      // Arrange
      const { site } = await setupSite()
      const navbarContent = { foo: "bar" }
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      await caller.setNavbar({
        siteId: site.id,
        navbar: JSON.stringify(navbarContent),
      })

      // Assert
      const newNavbar = await db
        .selectFrom("Navbar")
        .where("siteId", "=", site.id)
        .selectAll()
        .executeTakeFirstOrThrow()
      expect(newNavbar.content).toEqual(navbarContent)
      const auditLog = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLog).toHaveLength(2)
      expect(
        auditLog.some(({ eventType }) => {
          return eventType === AuditLogEvent.NavbarUpdate
        }),
      ).toEqual(true)
      expect(
        auditLog.some(({ eventType }) => {
          return eventType === AuditLogEvent.Publish
        }),
      ).toEqual(true)
      expect(
        auditLog.every(({ userId }) => {
          return userId === session.userId
        }),
      ).toEqual(true)
    })
  })

  describe("getLocalisedSitemap", () => {
    it("should throw 401 if not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.getLocalisedSitemap({
        siteId: 1,
        resourceId: 1,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should throw 403 if user does not have read access to the site", async () => {
      // Arrange
      const { site, page } = await setupPageResource({
        resourceType: ResourceType.Page,
      })

      // Act
      const result = caller.getLocalisedSitemap({
        siteId: site.id,
        resourceId: parseInt(page.id),
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should return the localised sitemap", async () => {
      // Arrange
      const { site, page } = await setupPageResource({
        resourceType: ResourceType.Page,
      })
      await setupPageResource({
        resourceType: ResourceType.RootPage, // prerequisite
        siteId: site.id,
      })
      await setupEditorPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.getLocalisedSitemap({
        siteId: site.id,
        resourceId: parseInt(page.id),
      })

      // Assert
      expect(result).toBeDefined()
    })
  })

  describe("getNotification", () => {
    it("should throw 401 if user is not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.getNotification({ siteId: 1 })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should throw 403 if user does not have read access to the site", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = caller.getNotification({ siteId: site.id })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should return empty object if site notification is not set", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = await caller.getNotification({ siteId: site.id })

      // Assert
      expect(result).toEqual({})
    })

    it("should return the notification with the content in `prose` even if the base content is in `text` format", async () => {
      // Arrange
      const { site } = await setupSite()
      const title = "hello"
      const content = "world"
      await db
        .updateTable("Site")
        .set((eb) => ({
          config: eb(
            "Site.config",
            "||",
            // @ts-expect-error JSON concat operator replaces the entire notification object if it exists, but Kysely does not have types for this.
            jsonb({
              // NOTE: This is in the old format
              notification: {
                title,
                content: [{ type: "text", text: content }],
              },
            }),
          ),
        }))
        .where("id", "=", site.id)
        .execute()
      await setupEditorPermissions({
        userId: session.userId,
        siteId: site.id,
      })
      const expected = generateNotification({ title, content })

      // Act
      const actual = await caller.getNotification({ siteId: site.id })

      // Assert
      expect(actual).toEqual(expected)
    })
  })

  describe("setNotification", () => {
    beforeEach(async () => {
      await resetTables("AuditLog")
    })

    it("should throw 401 if user is not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.setNotification({
        siteId: 1,
        notification: {
          notification: { title: "foo" },
        },
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
      await expect(db.selectFrom("AuditLog").execute()).resolves.toHaveLength(0)
    })

    it("should throw 403 if user does not have write access to the site", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = caller.setNotification({
        siteId: site.id,
        notification: {
          notification: { title: "foo" },
        },
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
      await expect(db.selectFrom("AuditLog").execute()).resolves.toHaveLength(0)
    })

    it("should throw 403 if user has publisher access to the site", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupPublisherPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      const result = caller.setNotification({
        siteId: site.id,
        notification: {
          notification: { title: "foo" },
        },
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
      await expect(db.selectFrom("AuditLog").execute()).resolves.toHaveLength(0)
    })

    it("should save changes to the site notification successfully if one exists", async () => {
      // Arrange
      const { site } = await setupSite()
      await db
        .updateTable("Site")
        .set((eb) => ({
          config: eb(
            "Site.config",
            "||",
            // @ts-expect-error JSON concat operator replaces the entire notification object if it exists, but Kysely does not have types for this.
            jsonb({
              notification: { content: [{ type: "text", text: "bar" }] },
            }),
          ),
        }))
        .where("id", "=", site.id)
        .execute()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })
      const notification = generateNotification({ title: "foo" })

      // Act
      await caller.setNotification({
        siteId: site.id,
        notification,
      })

      // Assert
      const newSite = await db
        .selectFrom("Site")
        .where("id", "=", site.id)
        .select("Site.config")
        .executeTakeFirstOrThrow()
      expect(newSite.config.notification).toEqual(notification.notification)
      const auditLog = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLog).toHaveLength(2)
      expect(
        auditLog.some(({ eventType }) => {
          return eventType === AuditLogEvent.SiteConfigUpdate
        }),
      ).toEqual(true)
      expect(
        auditLog.some(({ eventType }) => {
          return eventType === AuditLogEvent.Publish
        }),
      ).toEqual(true)
      expect(
        auditLog.every(({ userId }) => {
          return userId === session.userId
        }),
      ).toEqual(true)
    })

    it("should add the site notification successfully if one did exist before", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })
      const notification = generateNotification({ title: "foo" })

      // Act
      await caller.setNotification({
        siteId: site.id,
        notification,
      })

      // Assert
      const newSite = await db
        .selectFrom("Site")
        .where("id", "=", site.id)
        .select("Site.config")
        .executeTakeFirstOrThrow()
      expect(newSite.config.notification).toEqual(notification.notification)
      const auditLog = await db
        .selectFrom("AuditLog")
        .selectAll()
        .executeTakeFirst()
      expect(auditLog).toBeDefined()
      expect(auditLog?.eventType).toEqual(AuditLogEvent.SiteConfigUpdate)
      expect(auditLog?.userId).toEqual(session.userId)
    })

    it("should remove the site notification successfully if notification is disabled", async () => {
      // Arrange
      const { site } = await setupSite()
      await db
        .updateTable("Site")
        .set((eb) => ({
          config: eb(
            "Site.config",
            "||",
            // @ts-expect-error JSON concat operator replaces the entire notification object if it exists, but Kysely does not have types for this.
            jsonb({
              notification: { content: [{ type: "text", text: "bar" }] },
            }),
          ),
        }))
        .where("id", "=", site.id)
        .execute()
      await setupAdminPermissions({
        userId: session.userId,
        siteId: site.id,
      })

      // Act
      await caller.setNotification({
        siteId: site.id,
        notification: {},
      })

      // Assert
      const newSite = await db
        .selectFrom("Site")
        .where("id", "=", site.id)
        .select("Site.config")
        .executeTakeFirstOrThrow()
      expect(newSite.config.notification).toBeUndefined()
      const auditLog = await db
        .selectFrom("AuditLog")
        .selectAll()
        .executeTakeFirst()
      expect(auditLog).toBeDefined()
      expect(auditLog?.eventType).toEqual(AuditLogEvent.SiteConfigUpdate)
      expect(auditLog?.userId).toEqual(session.userId)
    })
  })

  describe("setSiteConfigByAdmin", () => {
    beforeEach(async () => {
      await resetTables("AuditLog", "Navbar", "Footer")
    })

    it("should throw 401 if user is not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.setSiteConfigByAdmin({
        siteId: 1,
        config: "config",
        theme: "theme",
        navbar: "navbar",
        footer: "footer",
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
      await expect(db.selectFrom("AuditLog").execute()).resolves.toHaveLength(0)
    })

    it("should throw 403 if user is not an Isomer Core Admin", async () => {
      // Arrange
      // user has no IsomerAdmin entry — should be rejected

      // Act
      const result = caller.setSiteConfigByAdmin({
        siteId: 1,
        config: "config",
        theme: "theme",
        navbar: "navbar",
        footer: "footer",
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should save changes to the site config, navbar and footer successfully if user is an Isomer Core Admin", async () => {
      // Arrange
      const NEW_CONFIG = `"config"`
      const NEW_THEME = `"theme"`
      const NEW_NAVBAR = `"navbar"`
      const NEW_FOOTER = `"footer"`
      const { site } = await setupSite()
      await setupIsomerAdmin({
        userId: session.userId!,
        role: IsomerAdminRole.Core,
      })

      // Act
      await caller.setSiteConfigByAdmin({
        siteId: site.id,
        config: NEW_CONFIG,
        theme: NEW_THEME,
        navbar: NEW_NAVBAR,
        footer: NEW_FOOTER,
      })

      // Assert
      const newSite = await db
        .selectFrom("Site")
        .where("id", "=", site.id)
        .selectAll()
        .executeTakeFirstOrThrow()
      const newNavbar = await db
        .selectFrom("Navbar")
        .where("siteId", "=", site.id)
        .selectAll()
        .executeTakeFirstOrThrow()
      const newFooter = await db
        .selectFrom("Footer")
        .where("siteId", "=", site.id)
        .selectAll()
        .executeTakeFirstOrThrow()
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()

      expect(newSite.config).toEqual(NEW_CONFIG.replaceAll(`"`, ""))
      expect(newSite.theme).toEqual(NEW_THEME.replaceAll(`"`, ""))
      expect(newNavbar.content).toEqual(NEW_NAVBAR.replaceAll(`"`, ""))
      expect(newFooter.content).toEqual(NEW_FOOTER.replaceAll(`"`, ""))
      expect(auditLogs).toHaveLength(4)
      expect(
        auditLogs.some(
          (log) => log.eventType === AuditLogEvent.SiteConfigUpdate,
        ),
      ).toBe(true)
      expect(
        auditLogs.some((log) => log.eventType === AuditLogEvent.NavbarUpdate),
      ).toBe(true)
      expect(
        auditLogs.some((log) => log.eventType === AuditLogEvent.FooterUpdate),
      ).toBe(true)
      expect(
        auditLogs.some((log) => log.eventType === AuditLogEvent.Publish),
      ).toBe(true)
      expect(auditLogs.every((log) => log.userId === session.userId)).toBe(true)
    })

    it("should save changes to the site config, navbar and footer successfully if user is an Isomer Migrator Admin", async () => {
      // Arrange
      const NEW_CONFIG = `"config"`
      const NEW_THEME = `"theme"`
      const NEW_NAVBAR = `"navbar"`
      const NEW_FOOTER = `"footer"`
      const { site } = await setupSite()
      await setupIsomerAdmin({
        userId: session.userId!,
        role: IsomerAdminRole.Migrator,
      })

      // Act
      await caller.setSiteConfigByAdmin({
        siteId: site.id,
        config: NEW_CONFIG,
        theme: NEW_THEME,
        navbar: NEW_NAVBAR,
        footer: NEW_FOOTER,
      })

      // Assert
      const newSite = await db
        .selectFrom("Site")
        .where("id", "=", site.id)
        .selectAll()
        .executeTakeFirstOrThrow()
      const newNavbar = await db
        .selectFrom("Navbar")
        .where("siteId", "=", site.id)
        .selectAll()
        .executeTakeFirstOrThrow()
      const newFooter = await db
        .selectFrom("Footer")
        .where("siteId", "=", site.id)
        .selectAll()
        .executeTakeFirstOrThrow()
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()

      expect(newSite.config).toEqual(NEW_CONFIG.replaceAll(`"`, ""))
      expect(newSite.theme).toEqual(NEW_THEME.replaceAll(`"`, ""))
      expect(newNavbar.content).toEqual(NEW_NAVBAR.replaceAll(`"`, ""))
      expect(newFooter.content).toEqual(NEW_FOOTER.replaceAll(`"`, ""))
      expect(auditLogs).toHaveLength(4)
      expect(
        auditLogs.some(
          (log) => log.eventType === AuditLogEvent.SiteConfigUpdate,
        ),
      ).toBe(true)
      expect(
        auditLogs.some((log) => log.eventType === AuditLogEvent.NavbarUpdate),
      ).toBe(true)
      expect(
        auditLogs.some((log) => log.eventType === AuditLogEvent.FooterUpdate),
      ).toBe(true)
      expect(
        auditLogs.some((log) => log.eventType === AuditLogEvent.Publish),
      ).toBe(true)
      expect(auditLogs.every((log) => log.userId === session.userId)).toBe(true)
    })

    it("should persist and reload valid config, theme, navbar, and footer JSON", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupIsomerAdmin({
        userId: session.userId!,
        role: IsomerAdminRole.Core,
      })
      const newConfig = {
        theme: "isomer-next",
        siteName: "Updated by admin",
        logoUrl: "https://example.com/logo.svg",
        isGovernment: true,
        url: "https://www.example.gov.sg",
      }
      const newTheme = {
        colors: {
          brand: {
            canvas: {
              default: "#111111",
              alt: "#222222",
              backdrop: "#333333",
              inverse: "#444444",
            },
            interaction: {
              default: "#555555",
              hover: "#666666",
              pressed: "#777777",
            },
          },
        },
      }
      const newNavbar = { items: [{ name: "Admin nav", url: "/admin-nav" }] }
      const newFooter = {
        contactUsLink: "/contact-admin",
        feedbackFormLink: "https://www.form.gov.sg",
        privacyStatementLink: "/privacy",
        termsOfUseLink: "/terms-of-use",
        siteNavItems: [{ title: "Admin footer", url: "/admin-footer" }],
      }

      // Act
      await caller.setSiteConfigByAdmin({
        siteId: site.id,
        config: JSON.stringify(newConfig),
        theme: JSON.stringify(newTheme),
        navbar: JSON.stringify(newNavbar),
        footer: JSON.stringify(newFooter),
      })

      // Assert
      await expect(caller.getConfig({ id: site.id })).resolves.toMatchObject(
        newConfig,
      )
      await expect(caller.getTheme({ id: site.id })).resolves.toEqual(newTheme)
      await expect(caller.getNavbar({ id: site.id })).resolves.toMatchObject({
        content: newNavbar,
      })
      await expect(caller.getFooter({ id: site.id })).resolves.toMatchObject({
        content: newFooter,
      })
    })
  })

  describe("create", () => {
    it("should throw 401 if user is not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.create({
        siteName: "foo",
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should throw 403 if user is not an Isomer Core Admin", async () => {
      // Arrange
      // user has no IsomerAdmin entry — should be rejected

      // Act
      const result = caller.create({
        siteName: "foo",
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should create a new site with default config, pages, and implicit Isomer admin access", async () => {
      // Arrange
      await setupIsomerAdmin({
        userId: session.userId!,
        role: IsomerAdminRole.Core,
      })
      const otherCoreUser = await setupUser({
        email: "other-core@mock.com",
      })
      await setupIsomerAdmin({
        userId: otherCoreUser.id,
        role: IsomerAdminRole.Core,
      })
      const regularUser = await setupUser({
        email: "regular@mock.com",
      })

      // Act
      const result = await caller.create({
        siteName: "foo",
      })

      // Assert
      expect(result).toEqual({
        siteId: expect.any(Number),
        siteName: "foo",
      })

      const site = await db
        .selectFrom("Site")
        .where("id", "=", result.siteId)
        .selectAll()
        .executeTakeFirstOrThrow()
      expect(site.name).toBe("foo")
      expect(site.config).toMatchObject({
        theme: "isomer-next",
        siteName: "foo",
        url: "https://www.isomer.gov.sg",
        logoUrl: "https://www.isomer.gov.sg/images/isomer-logo.svg",
        isGovernment: true,
      })
      expect(site.theme).toMatchObject({
        colors: {
          brand: {
            canvas: { inverse: "#00405f" },
            interaction: { default: "#00405f" },
          },
        },
      })

      const navbar = await db
        .selectFrom("Navbar")
        .where("siteId", "=", result.siteId)
        .select("content")
        .executeTakeFirstOrThrow()
      expect(navbar.content).toEqual(NAVBAR_CONTENT)

      const footer = await db
        .selectFrom("Footer")
        .where("siteId", "=", result.siteId)
        .select("content")
        .executeTakeFirstOrThrow()
      expect(footer.content).toEqual(FOOTER)

      const home = await db
        .selectFrom("Resource")
        .where("siteId", "=", result.siteId)
        .where("type", "=", ResourceType.RootPage)
        .select(["title", "permalink", "state"])
        .executeTakeFirstOrThrow()
      expect(home).toMatchObject({
        title: "Home",
        permalink: "",
        state: ResourceState.Published,
      })

      const search = await db
        .selectFrom("Resource")
        .where("siteId", "=", result.siteId)
        .where("permalink", "=", "search")
        .select(["title", "type", "state"])
        .executeTakeFirstOrThrow()
      expect(search).toMatchObject({
        title: "Search",
        type: ResourceType.Page,
        state: ResourceState.Published,
      })

      const explicitPermissions = await db
        .selectFrom("ResourcePermission")
        .where("siteId", "=", result.siteId)
        .selectAll()
        .execute()
      expect(explicitPermissions).toHaveLength(0)

      await expect(
        getResourcePermission({
          userId: session.userId!,
          siteId: result.siteId,
        }),
      ).resolves.toEqual([{ role: RoleType.Admin }])
      await expect(
        getResourcePermission({
          userId: otherCoreUser.id,
          siteId: result.siteId,
        }),
      ).resolves.toEqual([{ role: RoleType.Admin }])
      await expect(
        getResourcePermission({
          userId: regularUser.id,
          siteId: result.siteId,
        }),
      ).resolves.toEqual([])
    })

    it.each(["", " ", "\t", "\n", " \t\n "])(
      "should reject empty or whitespace-only siteName",
      async (siteName) => {
        // Arrange
        await setupIsomerAdmin({
          userId: session.userId!,
          role: IsomerAdminRole.Core,
        })

        // Act
        const result = caller.create({
          siteName,
        })

        // Assert
        await expect(result).rejects.toMatchObject({
          code: "BAD_REQUEST",
          message: expect.stringContaining("Site name is required"),
        })
      },
    )
  })

  describe("publish", () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it("should throw 401 if user is not logged in", async () => {
      // Arrange
      const unauthedSession = applySession()
      const unauthedCaller = createCaller(createMockRequest(unauthedSession))

      // Act
      const result = unauthedCaller.publish({
        siteId: 1,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "UNAUTHORIZED" }),
      )
    })

    it("should throw 403 if user is not an Isomer Core Admin", async () => {
      // Arrange
      const { site } = await setupSite()
      // user has no IsomerAdmin entry — should be rejected

      // Act
      const result = caller.publish({
        siteId: site.id,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "FORBIDDEN",
          message:
            "You do not have sufficient permissions to perform this action",
        }),
      )
    })

    it("should no-op publish when the site has no CodeBuild ID", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupIsomerAdmin({
        userId: session.userId!,
        role: IsomerAdminRole.Core,
      })
      const startProjectByIdSpy = vi.spyOn(awsUtils, "startProjectById")

      // Act
      const result = await caller.publish({
        siteId: site.id,
      })

      // Assert
      expect(result).toBeUndefined()
      expect(startProjectByIdSpy).not.toHaveBeenCalled()
    })

    it("should start a CodeBuild publish when the site has a CodeBuild ID", async () => {
      // Arrange
      const { site } = await setupSite()
      await db
        .updateTable("Site")
        .set({ codeBuildId: "test-codebuild-project-id" })
        .where("id", "=", site.id)
        .execute()
      await setupIsomerAdmin({
        userId: session.userId!,
        role: IsomerAdminRole.Core,
      })
      vi.spyOn(awsUtils, "computeBuildChanges").mockResolvedValue({
        isNewBuildNeeded: true,
      })
      const startProjectByIdSpy = vi
        .spyOn(awsUtils, "startProjectById")
        .mockResolvedValue({
          id: "test-build-id",
          startTime: new Date("2024-01-01T00:00:00.000Z"),
        })

      // Act
      const result = await caller.publish({
        siteId: site.id,
      })

      // Assert
      expect(result).toBeUndefined()
      expect(startProjectByIdSpy).toHaveBeenCalledWith(
        expect.anything(),
        "test-codebuild-project-id",
      )
    })
  })
})

const assertAuditLog = async (sessionUserId?: string) => {
  const auditLog = await db.selectFrom("AuditLog").selectAll().execute()
  expect(auditLog).toHaveLength(2)
  expect(
    auditLog.some(({ eventType }) => {
      return eventType === AuditLogEvent.SiteConfigUpdate
    }),
  ).toEqual(true)
  expect(
    auditLog.some(({ eventType }) => {
      return eventType === AuditLogEvent.Publish
    }),
  ).toEqual(true)
  expect(
    auditLog.every(({ userId }) => {
      return userId === sessionUserId
    }),
  ).toEqual(true)
}
