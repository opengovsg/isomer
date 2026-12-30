import type { IsomerSchema } from "@opengovsg/isomer-components"
import { Client } from "@modelcontextprotocol/client"
import { InMemoryTransport } from "@modelcontextprotocol/server"
import { resetTables } from "tests/integration/helpers/db"
import {
  collectionPageBlobContent,
  setupAdminPermissions,
  setupCollection,
  setupCollectionPage,
  setupEditorPermissions,
  setupFolder,
  setupPageResource,
  setupSite,
  setupUser,
} from "tests/integration/helpers/seed"
import { onTestFinished } from "vitest"
import {
  createDefaultDateFilter,
  createDefaultTagCategory,
} from "~/features/editing-experience/components/form-builder/renderers/controls/constants"
import { IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY } from "~/lib/growthbook"
import { mockFeatureFlags } from "~/lib/growthbookOffline"
import { generateSignedPutUrl } from "~/lib/s3"
import { ResourceState } from "~prisma/generated/generatedEnums"

import type { User } from "../../database"
import type { McpPrincipal } from "../mcp.auth"
import { createCollectionIndexJson } from "../../collection/collection.service"
import { db, jsonb } from "../../database"
import { getPageRevision } from "../../page/page.service"
import { createFolderIndexPage } from "../../page/page.service"
import * as permissionsService from "../../permissions/permissions.service"
import { getBlobOfResource } from "../../resource/resource.service"
import { PAGE_BLOB, SEARCH_PAGE_BLOB } from "../../site/constants"
import { getComponentExample } from "../mcp.components"
import { CONTENT_PAGE_EXAMPLE, createStudioMcpServer } from "../mcp.tools"

// Presigning needs AWS credentials, which CI does not have.
vi.mock("~/lib/s3", () => ({
  generateSignedPutUrl: vi.fn(),
}))

// A getter, so a test can switch analytics off.
const analytics = vi.hoisted(() => ({ capture: vi.fn(), enabled: true }))
vi.mock("~/lib/posthogServer", () => ({
  get posthogServer() {
    return analytics.enabled ? { capture: analytics.capture } : undefined
  },
}))

const SIGNED_URL = "https://isomer-assets.s3.amazonaws.com/signed"

const connect = async (principal: McpPrincipal) => {
  const server = createStudioMcpServer(principal)
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair()
  await server.connect(serverTransport)
  const client = new Client({ name: "test", version: "1.0.0" })
  await client.connect(clientTransport)
  return client
}

const callTool = async (
  principal: McpPrincipal,
  name: string,
  args: Record<string, unknown> = {},
) => {
  const client = await connect(principal)
  const result = await client.callTool({ name, arguments: args })
  const [first] = result.content as { type: "text"; text: string }[]
  return {
    isError: result.isError === true,
    text: first?.text ?? "",
    json: () => JSON.parse(first?.text ?? "null") as unknown,
  }
}

describe("mcp.tools", () => {
  let user: User

  const principalFor = (): McpPrincipal => ({
    user: { id: user.id, email: user.email, name: user.name },
    clientId: "https://claude.ai/oauth/claude-code-client-metadata",
    sessionId: "session",
  })

  beforeEach(async () => {
    await resetTables(
      "AuditLog",
      "ResourcePermission",
      "Blob",
      "Version",
      "Resource",
      "Site",
      "User",
    )
    user = await setupUser({ email: "editor@mock.com", isDeleted: false })
  })

  describe("list_sites", () => {
    it("lists only sites the user has a role on", async () => {
      // Arrange
      const { site: withRole } = await setupSite()
      await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: withRole.id })

      // Act
      const result = await callTool(principalFor(), "list_sites")

      // Assert
      expect(result.json()).toEqual([
        expect.objectContaining({ siteId: withRole.id, role: "Editor" }),
      ])
    })
  })

  describe("list_folder", () => {
    it("lists the homepage at the root, and each folder's index page and live status", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const { page: homepage } = await setupPageResource({
        resourceType: "RootPage",
        siteId: site.id,
      })
      const { folder } = await setupFolder({ siteId: site.id })
      const { page: indexPage } = await setupPageResource({
        resourceType: "IndexPage",
        siteId: site.id,
        parentId: folder.id,
        state: ResourceState.Published,
        userId: user.id,
      })

      // Act
      const result = await callTool(principalFor(), "list_folder", {
        siteId: site.id,
      })

      // Assert
      const { items } = result.json() as { items: unknown[] }
      expect(items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: Number(homepage.id),
            type: "RootPage",
            permalink: "/",
          }),
          expect.objectContaining({
            id: Number(folder.id),
            indexPageId: Number(indexPage.id),
            isPublished: true,
          }),
        ]),
      )
    })

    it("returns each item's full permalink", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const { folder } = await setupFolder({
        siteId: site.id,
        permalink: "grants",
      })
      await setupPageResource({
        resourceType: "Page",
        siteId: site.id,
        parentId: folder.id,
        permalink: "apply",
      })

      // Act
      const result = await callTool(principalFor(), "list_folder", {
        siteId: site.id,
        folderId: Number(folder.id),
      })

      // Assert
      expect(result.json()).toMatchObject({
        items: [{ permalink: "/grants/apply" }],
      })
    })

    it("refuses a site the user has no role on", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = await callTool(principalFor(), "list_folder", {
        siteId: site.id,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/permissions/)
    })
  })

  describe("search_pages", () => {
    it("returns numeric IDs and count, including the homepage", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const { page: homepage } = await setupPageResource({
        resourceType: "RootPage",
        siteId: site.id,
        title: "Grants hub",
      })
      const { page } = await setupPageResource({
        resourceType: "Page",
        siteId: site.id,
        title: "Grants",
      })

      // Act
      const result = await callTool(principalFor(), "search_pages", {
        siteId: site.id,
        query: "grants",
      })

      // Assert
      const { totalCount, resources } = result.json() as {
        totalCount: unknown
        resources: { id: unknown }[]
      }
      expect(totalCount).toBe(2)
      expect(resources.map(({ id }) => id).sort()).toEqual(
        [Number(homepage.id), Number(page.id)].sort(),
      )
    })

    it("returns a landing page at its folder's public path", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const { folder } = await setupFolder({
        siteId: site.id,
        permalink: "grants",
        title: "Grants",
      })
      const { page: indexPage } = await setupPageResource({
        resourceType: "IndexPage",
        siteId: site.id,
        parentId: folder.id,
        title: "Grants",
      })

      // Act
      const result = await callTool(principalFor(), "search_pages", {
        siteId: site.id,
        query: "grants",
      })

      // Assert
      const { resources } = result.json() as {
        resources: { id: number; fullPermalink: string }[]
      }
      expect(resources).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: Number(indexPage.id),
            fullPermalink: "/grants",
          }),
          expect.objectContaining({
            id: Number(folder.id),
            fullPermalink: "/grants",
          }),
        ]),
      )
    })

    it("refuses a site the user has no role on", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = await callTool(principalFor(), "search_pages", {
        siteId: site.id,
        query: "grants",
      })

      // Assert
      expect(result.isError).toBe(true)
    })
  })

  describe("usage analytics", () => {
    it("captures each tool call against the user and site", async () => {
      // Arrange
      const { page, site } = await setupPageResource({ resourceType: "Page" })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      analytics.capture.mockClear()

      // Act
      await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })

      // Assert
      expect(analytics.capture).toHaveBeenCalledWith({
        distinctId: user.id,
        event: "mcp_tool_called",
        properties: {
          tool: "get_page",
          client_id: principalFor().clientId,
          is_error: false,
        },
        groups: { site: String(site.id) },
      })
    })

    it("marks refused calls as errors", async () => {
      // Arrange
      const { page, site } = await setupPageResource({ resourceType: "Page" })
      analytics.capture.mockClear()

      // Act
      await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })

      // Assert
      // Not grouped: the officer has no role on that site.
      expect(analytics.capture).toHaveBeenCalledWith(
        expect.objectContaining({
          properties: expect.objectContaining({ is_error: true }),
          groups: undefined,
        }),
      )
    })

    it("captures each connection once the client finishes initialising", async () => {
      // Arrange
      analytics.capture.mockClear()

      // Act
      await connect(principalFor())

      // Assert
      expect(analytics.capture).toHaveBeenCalledWith({
        distinctId: user.id,
        event: "mcp_connected",
        properties: { client_id: principalFor().clientId },
      })
    })

    it("still answers when analytics is not configured", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      analytics.enabled = false

      // Act
      const result = await callTool(principalFor(), "list_sites").finally(
        () => {
          analytics.enabled = true
        },
      )

      // Assert
      expect(result.isError).toBe(false)
    })
  })

  describe("get_page", () => {
    it("returns the draft with the revision update_page expects", async () => {
      // Arrange
      const { page, site } = await setupPageResource({ resourceType: "Page" })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const blob = await getBlobOfResource({ db, resourceId: page.id })

      // Act
      const result = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })

      // Assert
      expect(result.isError).toBe(false)
      expect(result.json()).toMatchObject({
        pageId: Number(page.id),
        revision: getPageRevision(blob.content),
        content: blob.content,
      })
    })

    it("says a draft-only page is not published, without claiming it never was", async () => {
      // Arrange
      const { page, site } = await setupPageResource({ resourceType: "Page" })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
        view: "published",
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toBe("This page is not published")
    })

    it("refuses a site the user has no role on", async () => {
      // Arrange
      const { page, site } = await setupPageResource({ resourceType: "Page" })

      // Act
      const result = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/permissions/)
    })
  })
  describe("create_page", () => {
    it("refuses a site the user has no role on", async () => {
      // Arrange
      const { site } = await setupSite()

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        title: "How to apply",
        permalink: "how-to-apply",
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/permissions/)
    })

    it("creates a draft page and audits it as an MCP change", async () => {
      // Arrange
      const { site } = await setupSite()
      const { folder } = await setupFolder({ siteId: site.id })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        folderId: Number(folder.id),
        title: "How to apply",
        permalink: "how-to-apply",
      })

      // Assert
      expect(result.isError).toBe(false)
      const { pageId } = result.json() as { pageId: number }
      const audit = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "ResourceCreate")
        .select("metadata")
        .executeTakeFirstOrThrow()
      expect(audit.metadata).toMatchObject({
        via: "mcp",
        mcpClientId: "https://claude.ai/oauth/claude-code-client-metadata",
        mcpSessionId: "session",
      })
      expect(pageId).toBeGreaterThan(0)
    })
  })

  describe("create_page with initial content", () => {
    // The example in the tool description doubles as the fixture, so it
    // cannot drift from the schema unnoticed.
    const initialContent = CONTENT_PAGE_EXAMPLE

    it("saves the content and returns the revision update_page expects", async () => {
      // Arrange
      const { site } = await setupSite()
      const { folder } = await setupFolder({ siteId: site.id })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const principal = principalFor()

      // Act
      const created = await callTool(principal, "create_page", {
        siteId: site.id,
        folderId: Number(folder.id),
        title: "How to apply",
        permalink: "how-to-apply",
        content: initialContent,
      })
      const { pageId, revision } = created.json() as {
        pageId: number
        revision: string
      }
      const read = await callTool(principal, "get_page", {
        siteId: site.id,
        pageId,
      })

      // Assert
      expect(created.isError).toBe(false)
      expect(read.json()).toMatchObject({ content: initialContent, revision })
    })

    it("refuses invalid content without creating a page", async () => {
      // Arrange
      const { site } = await setupSite()
      const { folder } = await setupFolder({ siteId: site.id })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        folderId: Number(folder.id),
        title: "How to apply",
        permalink: "how-to-apply",
        content: { layout: "content" },
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/Invalid page content/)
      const pages = await db
        .selectFrom("Resource")
        .where("siteId", "=", site.id)
        .where("permalink", "=", "how-to-apply")
        .select("id")
        .execute()
      expect(pages).toEqual([])
    })

    it("refuses a block the content layout does not offer", async () => {
      // Arrange
      const { site } = await setupSite()
      const { folder } = await setupFolder({ siteId: site.id })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        folderId: Number(folder.id),
        title: "How to apply",
        permalink: "how-to-apply",
        content: {
          ...CONTENT_PAGE_EXAMPLE,
          content: [PAGE_BLOB.content[0], ...CONTENT_PAGE_EXAMPLE.content],
        },
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/Not available on content pages: hero/)
    })

    it("refuses rich text Studio's editor cannot open", async () => {
      // Arrange
      const { site } = await setupSite()
      const { folder } = await setupFolder({ siteId: site.id })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        folderId: Number(folder.id),
        title: "How to apply",
        permalink: "how-to-apply",
        content: {
          ...CONTENT_PAGE_EXAMPLE,
          content: [
            {
              type: "prose",
              content: [
                {
                  type: "paragraph",
                  content: [
                    { type: "text", text: "pip", marks: [{ type: "code" }] },
                  ],
                },
              ],
            },
          ],
        },
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/\/content\/0: uses formatting/)
    })

    it("refuses a layout other than content", async () => {
      // Arrange
      const { site } = await setupSite()
      const { folder } = await setupFolder({ siteId: site.id })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        folderId: Number(folder.id),
        title: "Search",
        permalink: "search-2",
        content: SEARCH_PAGE_BLOB,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/content layout/)
    })
  })

  describe("page building guidance", () => {
    it("tells agents how Isomer pages work when they connect", async () => {
      // Act
      const client = await connect(principalFor())

      // Assert
      const instructions = client.getInstructions()
      expect(instructions).toMatch(/list_components/)
      // Studio's editor offers heading levels 2 to 5 only.
      expect(instructions).toMatch(/levels 2 to 5/)
      // Only site admins can create at the root.
      expect(instructions).toMatch(/folderId/)
      expect(instructions).toMatch(/layout get_page returns/)
      expect(instructions).toMatch(/https: or mailto:/)
      expect(instructions).toMatch(/collectionFilters/)
    })

    it("lists the homepage's blocks, which update_page can save", async () => {
      // Act
      const result = await callTool(principalFor(), "list_components", {
        layout: "homepage",
      })

      // Assert
      expect(result.isError).toBe(false)
      const { components } = result.json() as { components: { type: string }[] }
      expect(components.map(({ type }) => type)).toContain("collectionblock")
    })

    it("offers no blocks for a collection page, whose layout shows none", async () => {
      // Act
      const result = await callTool(principalFor(), "list_components", {
        layout: "collection",
      })

      // Assert
      expect(result.json()).toMatchObject({ components: [] })
    })

    it("refuses a block the layout does not allow, naming the allowed ones", async () => {
      // Act
      const result = await callTool(principalFor(), "get_component_schema", {
        types: ["prose", "hero"],
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/Not available on content pages: hero/)
      expect(result.text).toMatch(/callout/)
    })
  })

  describe("update_page", () => {
    const setupEditablePage = async () => {
      const { page, site } = await setupPageResource({ resourceType: "Page" })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })
      const { revision, content } = read.json() as {
        revision: string
        content: Record<string, unknown>
      }
      return { page, site, revision, content }
    }

    it("saves the draft and returns a new revision", async () => {
      // Arrange
      const { page, site, revision, content } = await setupEditablePage()
      const edited = { ...content, content: [] }

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: edited,
      })

      // Assert
      expect(result.isError).toBe(false)
      expect(result.json()).toMatchObject({ pageId: Number(page.id) })
      const saved = await getBlobOfResource({ db, resourceId: page.id })
      expect(saved.content.content).toEqual([])
    })

    it("refuses a stale revision", async () => {
      // Arrange
      const { page, site, content } = await setupEditablePage()

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision: "stale",
        content,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/changed since/)
    })

    it("refuses content that fails the page schema", async () => {
      // Arrange
      const { page, site, revision } = await setupEditablePage()

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: { layout: "content" },
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/Invalid page content/)
    })

    const setupHomepage = async () => {
      const blob = await db
        .insertInto("Blob")
        .values({ content: jsonb(PAGE_BLOB) })
        .returning("id")
        .executeTakeFirstOrThrow()
      const { page, site } = await setupPageResource({
        resourceType: "RootPage",
        blobId: blob.id,
      })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })
      const { revision, content } = read.json() as {
        revision: string
        content: typeof PAGE_BLOB
      }
      return { page, site, revision, content }
    }

    // A draft as the JSON editor or an older Studio may have left it.
    const setupPageWithContent = async (
      resourceType: "Page" | "IndexPage",
      pageContent: IsomerSchema,
    ) => {
      const blob = await db
        .insertInto("Blob")
        .values({ content: jsonb(pageContent) })
        .returning("id")
        .executeTakeFirstOrThrow()
      const { page, site } = await setupPageResource({
        resourceType,
        blobId: blob.id,
      })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })
      const { revision, content } = read.json() as {
        revision: string
        content: { content: { type: string; isHidden?: boolean }[] }
      }
      return { page, site, revision, content }
    }

    const save = (
      {
        page,
        site,
        revision,
      }: { page: { id: string }; site: { id: number }; revision: string },
      content: unknown,
    ) =>
      callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content,
      })

    describe("with the editor's field rules", () => {
      it("refuses an image Studio did not upload", async () => {
        // Arrange
        const setup = await setupPageWithContent("Page", CONTENT_PAGE_EXAMPLE)

        // Act
        const result = await save(setup, {
          ...setup.content,
          content: [
            ...setup.content.content,
            {
              ...(getComponentExample("image") as Record<string, unknown>),
              src: "https://example.com/poster.png",
            },
          ],
        })

        // Assert
        expect(result.isError).toBe(true)
        expect(result.text).toMatch(/create_asset_upload/)
      })

      const setupCollectionIndex = async () => {
        const { site, collection } = await setupCollection()
        const blob = await db
          .insertInto("Blob")
          .values({ content: jsonb(createCollectionIndexJson("News")) })
          .returning("id")
          .executeTakeFirstOrThrow()
        const { page } = await setupPageResource({
          resourceType: "IndexPage",
          siteId: site.id,
          parentId: collection.id,
          blobId: blob.id,
        })
        return { site, page }
      }

      const addFilter = async (
        setup: {
          site: { id: number }
          page: { id: string }
        },
        filter: unknown = createDefaultTagCategory(),
      ) => {
        const read = await callTool(principalFor(), "get_page", {
          siteId: setup.site.id,
          pageId: Number(setup.page.id),
        })
        const { revision, content } = read.json() as {
          revision: string
          content: { page: Record<string, unknown> }
        }
        return save(
          { ...setup, revision },
          {
            ...content,
            page: {
              ...content.page,
              tagCategories: [filter],
            },
          },
        )
      }

      it("refuses an Editor changing collection filters, as the editor does", async () => {
        // Arrange
        const setup = await setupCollectionIndex()
        await setupEditorPermissions({ userId: user.id, siteId: setup.site.id })

        // Act
        const result = await addFilter(setup)

        // Assert
        expect(result.isError).toBe(true)
        expect(result.text).toMatch(/site admins/)
      })

      it.each([
        ["text", createDefaultTagCategory],
        ["date", createDefaultDateFilter],
      ])(
        "lets an Admin add a %s filter, as the editor creates it",
        async (_, create) => {
          // Arrange
          const setup = await setupCollectionIndex()
          await setupAdminPermissions({
            userId: user.id,
            siteId: setup.site.id,
          })

          // Act
          const result = await addFilter(setup, create())

          // Assert
          expect(result.isError).toBe(false)
        },
      )

      it("does not report a failed permission lookup as a refusal", async () => {
        // Arrange
        const setup = await setupCollectionIndex()
        await setupAdminPermissions({ userId: user.id, siteId: setup.site.id })
        const original =
          permissionsService.bulkValidateUserPermissionsForResources
        const spy = vi.spyOn(
          permissionsService,
          "bulkValidateUserPermissionsForResources",
        )
        onTestFinished(() => spy.mockRestore())
        spy.mockImplementation((props) =>
          props.action === "create"
            ? Promise.reject(new Error("connection terminated"))
            : original(props),
        )

        // Act
        const result = await addFilter(setup)

        // Assert
        expect(result.isError).toBe(true)
        expect(result.text).not.toMatch(/site admins/)
      })
    })

    describe("with the editor's block rules", () => {
      const hero = PAGE_BLOB.content[0]
      const indexPage = createFolderIndexPage("Grants")

      it("keeps a block the layout no longer offers, as the editor does", async () => {
        // Arrange
        const setup = await setupPageWithContent("Page", {
          ...CONTENT_PAGE_EXAMPLE,
          content: [hero, ...CONTENT_PAGE_EXAMPLE.content],
        } as IsomerSchema)

        // Act
        const result = await save(setup, setup.content)

        // Assert
        expect(result.isError).toBe(false)
      })

      it("refuses adding another block the layout does not offer", async () => {
        // Arrange
        const setup = await setupPageWithContent("Page", {
          ...CONTENT_PAGE_EXAMPLE,
          content: [hero, ...CONTENT_PAGE_EXAMPLE.content],
        } as IsomerSchema)

        // Act
        const result = await save(setup, {
          ...setup.content,
          content: [...setup.content.content, hero],
        })

        // Assert
        expect(result.isError).toBe(true)
        expect(result.text).toMatch(/Not available on content pages: hero/)
      })

      it("refuses a second child pages block", async () => {
        // Arrange
        const setup = await setupPageWithContent("IndexPage", indexPage)

        // Act
        const result = await save(setup, {
          ...setup.content,
          content: [
            ...setup.content.content,
            getComponentExample("childrenpages"),
          ],
        })

        // Assert
        expect(result.isError).toBe(true)
        expect(result.text).toMatch(/only one childrenpages block/)
      })

      it("refuses removing the child pages block, which is hidden instead", async () => {
        // Arrange
        const setup = await setupPageWithContent("IndexPage", indexPage)

        // Act
        const result = await save(setup, {
          ...setup.content,
          content: setup.content.content.filter(
            ({ type }) => type !== "childrenpages",
          ),
        })

        // Assert
        expect(result.isError).toBe(true)
        expect(result.text).toMatch(/isHidden/)
      })

      it("saves the child pages block hidden", async () => {
        // Arrange
        const setup = await setupPageWithContent("IndexPage", indexPage)

        // Act
        const result = await save(setup, {
          ...setup.content,
          content: setup.content.content.map((block) =>
            block.type === "childrenpages"
              ? { ...block, isHidden: true }
              : block,
          ),
        })

        // Assert
        expect(result.isError).toBe(false)
      })

      it("refuses moving the homepage hero from the top", async () => {
        // Arrange
        const setup = await setupPageWithContent("Page", PAGE_BLOB)

        // Act
        const [first, ...rest] = setup.content.content
        const result = await save(setup, {
          ...setup.content,
          content: [...rest, first],
        })

        // Assert
        expect(result.isError).toBe(true)
        expect(result.text).toMatch(/hero/)
      })
    })

    it("saves a homepage draft in the homepage layout", async () => {
      // Arrange
      const { page, site, revision, content } = await setupHomepage()
      const [hero, , ...rest] = content.content
      const edited = { ...content, content: [hero, ...rest] }

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: edited,
      })

      // Assert
      expect(result.isError).toBe(false)
      const saved = await getBlobOfResource({ db, resourceId: page.id })
      expect(saved.content).toMatchObject({
        layout: "homepage",
        content: edited.content,
      })
    })

    it("refuses to move the homepage off the homepage layout", async () => {
      // Arrange
      const { page, site, revision } = await setupHomepage()

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: CONTENT_PAGE_EXAMPLE,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/keep "homepage"/)
    })

    it("saves an index page draft", async () => {
      // Arrange
      const { page, site } = await setupPageResource({
        resourceType: "IndexPage",
      })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })
      const { revision, content } = read.json() as {
        revision: string
        content: Record<string, unknown>
      }

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: { ...content, content: [] },
      })

      // Assert
      expect(result.isError).toBe(false)
    })

    it("audits a save as an MCP change", async () => {
      // Arrange
      const { page, site, revision, content } = await setupEditablePage()

      // Act
      await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: { ...content, content: [] },
      })

      // Assert
      const audit = await db
        .selectFrom("AuditLog")
        .where("eventType", "=", "ResourceUpdate")
        .select("metadata")
        .executeTakeFirstOrThrow()
      expect(audit.metadata).toMatchObject({
        via: "mcp",
        mcpClientId: principalFor().clientId,
        mcpSessionId: principalFor().sessionId,
      })
    })

    it("says a missing page is not found", async () => {
      // Arrange
      const { site } = await setupSite()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: 999999,
        revision: "any",
        content: CONTENT_PAGE_EXAMPLE,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toBe("Page not found")
    })

    it("refuses the root search page even after its layout is changed", async () => {
      // Arrange
      const { page, site } = await setupPageResource({
        resourceType: "Page",
        permalink: "search",
      })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })
      const { revision, content } = read.json() as {
        revision: string
        content: Record<string, unknown>
      }

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/cannot be edited/)
    })

    it("refuses to change the page's layout", async () => {
      // Arrange
      const { page, site, revision, content } = await setupEditablePage()

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision,
        content: { ...content, layout: "article" },
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/layout cannot change/)
    })

    it("refuses the search page", async () => {
      // Arrange
      const { page, site } = await setupEditablePage()
      await db
        .updateTable("Blob")
        .set({ content: jsonb(SEARCH_PAGE_BLOB) })
        .where("id", "=", page.draftBlobId)
        .execute()

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision: getPageRevision(SEARCH_PAGE_BLOB),
        content: SEARCH_PAGE_BLOB,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/cannot be edited/)
    })
  })

  describe("collection items", () => {
    const TOPIC = "6f1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d"
    const GRANTS = "7a2b3c4d-5e6f-4b7c-9d8e-0f1a2b3c4d5e"
    const LOANS = "8b3c4d5e-6f7a-4c8d-8e9f-1a2b3c4d5e6f"
    const EVENT = "9c4d5e6f-7a8b-4d9e-9f0a-2b3c4d5e6f7a"
    const STALE = "0d5e6f7a-8b9c-4e0f-8a1b-3c4d5e6f7a8b"
    const OTHER = "1e6f7a8b-9c0d-4f1a-9b2c-4d5e6f7a8b9c"

    // A collection whose published filters are a required "Topic" (Grants or
    // Loans) and an optional "Event date".
    const setupFilteredCollection = async () => {
      const { site, collection } = await setupCollection()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const index = createCollectionIndexJson("News")
      const indexBlob = await db
        .insertInto("Blob")
        .values({
          content: jsonb({
            ...index,
            page: {
              ...index.page,
              tagCategories: [
                {
                  ...createDefaultTagCategory(),
                  id: TOPIC,
                  label: "Topic",
                  isRequired: true,
                  options: [
                    { id: GRANTS, label: "Grants" },
                    { id: LOANS, label: "Loans" },
                  ],
                },
                {
                  ...createDefaultDateFilter(),
                  id: EVENT,
                  label: "Event date",
                  isRequired: false,
                },
              ],
            },
          }),
        })
        .returning("id")
        .executeTakeFirstOrThrow()
      await setupPageResource({
        resourceType: "IndexPage",
        siteId: site.id,
        parentId: collection.id,
        blobId: indexBlob.id,
        state: ResourceState.Published,
        userId: user.id,
      })
      return { site, collection }
    }

    const setupArticle = async (
      tagged: string[],
      dateTagged: { id: string; date: string }[] = [],
    ) => {
      const { site, collection } = await setupFilteredCollection()
      const { page } = await setupCollectionPage({
        siteId: site.id,
        parentId: collection.id,
        tagged,
        dateTagged,
      })

      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })
      const { revision, content, collectionFilters } = read.json() as {
        revision: string
        content: { page: Record<string, unknown> }
        collectionFilters: { id: string; label: string }[]
      }
      const saveTags = (pageFields: Record<string, unknown>) =>
        callTool(principalFor(), "update_page", {
          siteId: site.id,
          pageId: Number(page.id),
          revision,
          content: { ...content, page: { ...content.page, ...pageFields } },
        })
      return { revision, content, collectionFilters, saveTags }
    }

    it("shows the collection's filters, for tagging the article", async () => {
      // Act
      const { collectionFilters } = await setupArticle([GRANTS])

      // Assert
      expect(collectionFilters.map(({ id, label }) => [id, label])).toEqual([
        [TOPIC, "Topic"],
        [EVENT, "Event date"],
      ])
    })

    it("saves an article with tags from its collection", async () => {
      // Arrange
      const { saveTags } = await setupArticle([GRANTS])

      // Act
      const result = await saveTags({
        tagged: [LOANS],
        dateTagged: [{ id: EVENT, date: "2026-03-01" }],
      })

      // Assert
      expect(result.isError).toBe(false)
    })

    it("refuses a tag that is not one of the collection's options", async () => {
      // Arrange
      const { saveTags } = await setupArticle([GRANTS])

      // Act
      const result = await saveTags({ tagged: [GRANTS, OTHER] })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/not an option/)
    })

    it("refuses a date for a filter the collection does not have", async () => {
      // Arrange
      const { saveTags } = await setupArticle([GRANTS])

      // Act
      const result = await saveTags({
        dateTagged: [{ id: OTHER, date: "2026-03-01" }],
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/not a date filter/)
    })

    it("refuses removing a required filter's tag, as the editor does", async () => {
      // Arrange
      const { saveTags } = await setupArticle([GRANTS])

      // Act
      const result = await saveTags({ tagged: [] })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/Topic/)
    })

    const createItem = async (
      args:
        | Record<string, unknown>
        | ((siteId: number) => Promise<Record<string, unknown>>),
    ) => {
      const { site, collection } = await setupFilteredCollection()
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        folderId: Number(collection.id),
        title: "Grants for 2026",
        ...(typeof args === "function" ? await args(site.id) : args),
      })
      const created = result.isError
        ? undefined
        : await db
            .selectFrom("Resource")
            .where(
              "id",
              "=",
              String((result.json() as { pageId: number }).pageId),
            )
            .select(["type", "permalink", "parentId"])
            .executeTakeFirstOrThrow()
      return { site, collection, result, created }
    }

    const linkContent = (ref: string) => ({
      layout: "link" as const,
      page: {
        ref,
        summary: "This year's grants",
        category: "",
        date: "01/03/2026",
        tagged: [GRANTS],
      },
      content: [],
      version: "0.1.0",
    })

    it("creates an article in a collection, with its tags", async () => {
      // Act
      const { collection, result, created } = await createItem({
        permalink: "grants-2026",
        content: {
          ...collectionPageBlobContent([GRANTS]),
          page: {
            ...collectionPageBlobContent([GRANTS]).page,
            dateTagged: [{ id: EVENT, date: "2026-03-01" }],
          },
        },
      })

      // Assert
      expect(result.isError).toBe(false)
      expect(created).toEqual({
        type: "CollectionPage",
        permalink: "grants-2026",
        parentId: collection.id,
      })
    })

    it("fills in Studio's hidden category, which officers cannot set", async () => {
      // Arrange
      const { category: _, ...page } = collectionPageBlobContent([GRANTS])
        .page as Record<string, unknown>

      // Act
      const { site, result } = await createItem({
        permalink: "grants-2026",
        content: { ...collectionPageBlobContent([GRANTS]), page },
      })

      // Assert
      expect(result.isError).toBe(false)
      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: (result.json() as { pageId: number }).pageId,
      })
      expect(
        (read.json() as { content: { page: { category: string } } }).content
          .page.category,
      ).toBe("Feature Articles")
    })

    it("creates Studio's starter article when content is left out", async () => {
      // Act
      const { site, result, created } = await createItem({
        permalink: "grants-2026",
      })

      // Assert
      expect(created?.type).toBe("CollectionPage")
      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: (result.json() as { pageId: number }).pageId,
      })
      expect(
        (read.json() as { content: { layout: string } }).content.layout,
      ).toBe("article")
    })

    it("refuses a new article with a tag its collection does not offer", async () => {
      // Act
      const { result } = await createItem({
        permalink: "grants-2026",
        content: collectionPageBlobContent([OTHER]),
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/not an option/)
    })

    it("creates a collection link under a generated UUID permalink", async () => {
      // Act
      const { result, created } = await createItem(async (siteId) => {
        const { page: target } = await setupPageResource({
          resourceType: "Page",
          siteId,
        })
        return { content: linkContent(`[resource:${siteId}:${target.id}]`) }
      })

      // Assert
      expect(result.isError).toBe(false)
      expect(created?.type).toBe("CollectionLink")
      expect(created?.permalink).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      )
    })

    it("refuses a permalink for a collection link, which gets its own", async () => {
      // Act
      const { result } = await createItem({
        permalink: "grants-2026",
        content: linkContent("https://www.gov.sg"),
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/generated/)
    })

    it("requires a permalink for an article", async () => {
      // Act
      const { result } = await createItem({
        content: collectionPageBlobContent([GRANTS]),
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/permalink/)
    })

    it("refuses a content page in a collection", async () => {
      // Act
      const { result } = await createItem({
        permalink: "grants-2026",
        content: CONTENT_PAGE_EXAMPLE,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/article or link layout/)
    })

    it("refuses an article outside a collection", async () => {
      // Arrange
      const { site, folder } = await setupFolder()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
        folderId: Number(folder.id),
        title: "Grants for 2026",
        permalink: "grants-2026",
        content: collectionPageBlobContent([]),
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/content layout/)
    })

    it("lists, reads and edits a collection link", async () => {
      // Arrange
      const { site, collection } = await setupFilteredCollection()
      const { page: link } = await setupPageResource({
        resourceType: "CollectionLink",
        siteId: site.id,
        parentId: collection.id,
        blobId: (
          await db
            .insertInto("Blob")
            .values({ content: jsonb(linkContent("https://www.gov.sg")) })
            .returning("id")
            .executeTakeFirstOrThrow()
        ).id,
      })

      // Act
      const listed = await callTool(principalFor(), "list_folder", {
        siteId: site.id,
        folderId: Number(collection.id),
      })
      const read = await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(link.id),
      })
      const { revision, content, collectionFilters } = read.json() as {
        revision: string
        content: { page: Record<string, unknown> }
        collectionFilters: unknown[]
      }
      const save = (ref: string) =>
        callTool(principalFor(), "update_page", {
          siteId: site.id,
          pageId: Number(link.id),
          revision,
          content: { ...content, page: { ...content.page, ref } },
        })
      const toPage = await save(`[resource:${site.id}:${collection.id}]`)
      const toEmail = await save("mailto:grants@example.gov.sg")

      // Assert
      expect(
        (listed.json() as { items: { id: number }[] }).items.map(
          ({ id }) => id,
        ),
      ).toContain(Number(link.id))
      expect(collectionFilters).toHaveLength(2)
      expect(toPage.isError).toBe(false)
      expect(toEmail.isError).toBe(true)
      expect(toEmail.text).toMatch(/link "mailto:grants@example.gov.sg"/)
    })

    it("keeps tags already saved, and allows body edits without them", async () => {
      // Arrange
      // Saved before Topic became required, and with an option since removed.
      const { saveTags } = await setupArticle([STALE])

      // Act
      const result = await saveTags({})

      // Assert
      expect(result.isError).toBe(false)
    })
  })

  describe("create_asset_upload", () => {
    beforeEach(() => {
      vi.mocked(generateSignedPutUrl).mockReset().mockResolvedValue(SIGNED_URL)
    })

    it("returns an upload URL and the path page content uses", async () => {
      // Arrange
      const { page, site } = await setupPageResource({ resourceType: "Page" })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_asset_upload", {
        siteId: site.id,
        pageId: Number(page.id),
        fileName: "poster.png",
        fileSize: 1234,
      })

      // Assert
      expect(result.isError).toBe(false)
      const upload = result.json() as {
        path: string
        uploadUrl: string
        headers: Record<string, string>
        curlCommand: string
      }
      expect(upload.path).toMatch(
        new RegExp(`^/${site.id}/[0-9a-f-]{36}/poster\\.png$`),
      )
      expect(upload.uploadUrl).toBe(SIGNED_URL)
      // Every header S3 signed, for clients that skip the curl command.
      expect(upload.headers).toMatchObject({
        "Content-Type": "image/png",
        "Content-Length": "1234",
      })
      expect(upload.curlCommand).toContain(`'${SIGNED_URL}'`)
      // Quoted so the placeholder is not a shell redirection, and literal so
      // curl does not expand [] or {} in the file name.
      expect(upload.curlCommand).toContain("--globoff")
      expect(upload.curlCommand).toContain("--upload-file '<local-file-path>'")
      // The same key and exact size the browser upload signs.
      expect(vi.mocked(generateSignedPutUrl)).toHaveBeenCalledWith(
        expect.objectContaining({
          Key: upload.path.slice(1),
          ContentLength: 1234,
        }),
      )
    })

    it("refuses a site the user has no role on", async () => {
      // Arrange
      const { page, site } = await setupPageResource({ resourceType: "Page" })

      // Act
      const result = await callTool(principalFor(), "create_asset_upload", {
        siteId: site.id,
        pageId: Number(page.id),
        fileName: "poster.png",
        fileSize: 1234,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/permissions/)
      expect(vi.mocked(generateSignedPutUrl)).not.toHaveBeenCalled()
    })

    describe("with the asset registry on", () => {
      beforeEach(async () => {
        await resetTables("AssetLink", "Asset")
        mockFeatureFlags.set(IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY, true)
      })

      afterEach(() => {
        mockFeatureFlags.delete(IS_ASSET_REGISTRY_ENABLED_FEATURE_KEY)
      })

      it("registers the upload against the page and signs it private", async () => {
        // Arrange
        const { page, site } = await setupPageResource({ resourceType: "Page" })
        await setupEditorPermissions({ userId: user.id, siteId: site.id })

        // Act
        const result = await callTool(principalFor(), "create_asset_upload", {
          siteId: site.id,
          pageId: Number(page.id),
          fileName: "poster.png",
          fileSize: 1234,
        })

        // Assert
        const { path } = result.json() as { path: string }
        const assets = await db
          .selectFrom("Asset")
          .innerJoin("AssetLink", "AssetLink.assetId", "Asset.id")
          .select(["s3Key", "uploadedBy", "status", "resourceId", "source"])
          .execute()
        expect(assets).toEqual([
          {
            s3Key: path.slice(1),
            uploadedBy: user.id,
            status: "PENDING_UPLOAD",
            resourceId: page.id,
            source: "RESOURCE",
          },
        ])
        expect(vi.mocked(generateSignedPutUrl)).toHaveBeenCalledWith(
          expect.objectContaining({
            Key: path.slice(1),
            Tagging: "private=true",
          }),
        )
      })

      it("audits the upload as an MCP change", async () => {
        // Arrange
        const { page, site } = await setupPageResource({ resourceType: "Page" })
        await setupEditorPermissions({ userId: user.id, siteId: site.id })

        // Act
        await callTool(principalFor(), "create_asset_upload", {
          siteId: site.id,
          pageId: Number(page.id),
          fileName: "poster.png",
          fileSize: 1234,
        })

        // Assert
        const audit = await db
          .selectFrom("AuditLog")
          .where("eventType", "=", "AssetCreate")
          .select(["userId", "metadata"])
          .executeTakeFirstOrThrow()
        expect(audit).toMatchObject({
          userId: user.id,
          metadata: {
            via: "mcp",
            mcpClientId: principalFor().clientId,
            mcpSessionId: principalFor().sessionId,
          },
        })
      })

      it("registers nothing for a refused upload", async () => {
        // Arrange
        const { page, site } = await setupPageResource({ resourceType: "Page" })

        // Act
        const result = await callTool(principalFor(), "create_asset_upload", {
          siteId: site.id,
          pageId: Number(page.id),
          fileName: "poster.png",
          fileSize: 1234,
        })

        // Assert
        expect(result.isError).toBe(true)
        const assets = await db.selectFrom("Asset").select("id").execute()
        expect(assets).toEqual([])
      })
    })

    it("registers and tags nothing while the asset registry is off", async () => {
      // Arrange
      await resetTables("AssetLink", "Asset")
      const { page, site } = await setupPageResource({ resourceType: "Page" })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_asset_upload", {
        siteId: site.id,
        pageId: Number(page.id),
        fileName: "poster.png",
        fileSize: 1234,
      })

      // Assert
      expect(result.isError).toBe(false)
      const assets = await db.selectFrom("Asset").select("id").execute()
      expect(assets).toEqual([])
      expect(vi.mocked(generateSignedPutUrl)).toHaveBeenCalledWith(
        expect.objectContaining({ Tagging: undefined }),
      )
    })

    it("refuses a folder as the page", async () => {
      // Arrange
      const { site, folder } = await setupFolder()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_asset_upload", {
        siteId: site.id,
        pageId: Number(folder.id),
        fileName: "poster.png",
        fileSize: 1234,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toBe("Page not found")
      expect(vi.mocked(generateSignedPutUrl)).not.toHaveBeenCalled()
    })

    it("refuses an image over Studio's size limit", async () => {
      // Arrange
      const { page, site } = await setupPageResource({ resourceType: "Page" })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_asset_upload", {
        siteId: site.id,
        pageId: Number(page.id),
        fileName: "poster.png",
        fileSize: 50 * 1024 * 1024,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(vi.mocked(generateSignedPutUrl)).not.toHaveBeenCalled()
    })

    it("refuses SVGs, which Studio must sanitise", async () => {
      // Arrange
      const { page, site } = await setupPageResource({ resourceType: "Page" })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_asset_upload", {
        siteId: site.id,
        pageId: Number(page.id),
        fileName: "logo.svg",
        fileSize: 1234,
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(vi.mocked(generateSignedPutUrl)).not.toHaveBeenCalled()
    })
  })
})
