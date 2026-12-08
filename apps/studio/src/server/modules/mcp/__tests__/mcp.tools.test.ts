import { Client } from "@modelcontextprotocol/client"
import { InMemoryTransport } from "@modelcontextprotocol/server"
import { resetTables } from "tests/integration/helpers/db"
import {
  setupCollection,
  setupEditorPermissions,
  setupFolder,
  setupPageResource,
  setupSite,
  setupUser,
} from "tests/integration/helpers/seed"
import { posthogServer } from "~/lib/posthogServer"
import { generateSignedPutUrl } from "~/lib/s3"

import type { User } from "../../database"
import type { McpPrincipal } from "../mcp.auth"
import { db, jsonb } from "../../database"
import { getPageRevision } from "../../page/page.commands"
import { getBlobOfResource } from "../../resource/resource.service"
import { SEARCH_PAGE_BLOB } from "../../site/constants"
import { CONTENT_PAGE_EXAMPLE, createStudioMcpServer } from "../mcp.tools"

// Presigning needs AWS credentials, which CI does not have.
vi.mock("~/lib/s3", () => ({
  generateSignedPutUrl: vi.fn(),
}))

vi.mock("~/lib/posthogServer", () => ({
  posthogServer: { capture: vi.fn() },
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

  describe("usage analytics", () => {
    it("captures each tool call against the user and site", async () => {
      // Arrange
      const { page, site } = await setupPageResource({ resourceType: "Page" })
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      vi.mocked(posthogServer!.capture).mockClear()

      // Act
      await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })

      // Assert
      expect(vi.mocked(posthogServer!.capture)).toHaveBeenCalledWith({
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
      vi.mocked(posthogServer!.capture).mockClear()

      // Act
      await callTool(principalFor(), "get_page", {
        siteId: site.id,
        pageId: Number(page.id),
      })

      // Assert
      expect(vi.mocked(posthogServer!.capture)).toHaveBeenCalledWith(
        expect.objectContaining({
          properties: expect.objectContaining({ is_error: true }),
        }),
      )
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
      })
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
      await setupEditorPermissions({ userId: user.id, siteId: site.id })

      // Act
      const result = await callTool(principalFor(), "create_page", {
        siteId: site.id,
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
      expect(client.getInstructions()).toMatch(/list_components/)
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

    it("refuses collection pages", async () => {
      // Arrange
      const { site, collection } = await setupCollection()
      await setupEditorPermissions({ userId: user.id, siteId: site.id })
      const { page } = await setupPageResource({
        resourceType: "CollectionPage",
        siteId: site.id,
        parentId: collection.id,
      })

      // Act
      const result = await callTool(principalFor(), "update_page", {
        siteId: site.id,
        pageId: Number(page.id),
        revision: "any",
        content: {},
      })

      // Assert
      expect(result.isError).toBe(true)
      expect(result.text).toMatch(/Only ordinary pages/)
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

  describe("create_asset_upload", () => {
    beforeEach(() => {
      vi.mocked(generateSignedPutUrl).mockResolvedValue(SIGNED_URL)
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
      expect(upload.headers).toMatchObject({ "Content-Type": "image/png" })
      expect(upload.curlCommand).toContain(`'${SIGNED_URL}'`)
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
