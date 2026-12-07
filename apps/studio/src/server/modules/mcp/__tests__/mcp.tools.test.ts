import { Client } from "@modelcontextprotocol/client"
import { InMemoryTransport } from "@modelcontextprotocol/server"
import { resetTables } from "tests/integration/helpers/db"
import {
  setupEditorPermissions,
  setupPageResource,
  setupSite,
  setupUser,
} from "tests/integration/helpers/seed"

import type { User } from "../../database"
import type { McpPrincipal } from "../mcp.auth"
import { db } from "../../database"
import { getPageRevision } from "../../page/page.commands"
import { getBlobOfResource } from "../../resource/resource.service"
import { createStudioMcpServer } from "../mcp.tools"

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
})
