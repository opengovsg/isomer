import type { NextApiRequest, NextApiResponse } from "next"
import { createMocks } from "node-mocks-http"
import handler from "~/pages/api/mcp"

import type { McpPrincipal } from "../mcp.auth"
import { authenticateMcpToken, isMcpEnabledFor } from "../mcp.auth"
import { getProtectedResourceMetadataUrl } from "../mcp.constants"

vi.mock("../mcp.auth", () => ({
  authenticateMcpToken: vi.fn(),
  isMcpEnabledFor: vi.fn(),
}))

const HTTP_UNAUTHORIZED = 401
const HTTP_FORBIDDEN = 403

const PRINCIPAL: McpPrincipal = {
  user: { id: "user-1", email: "editor@open.gov.sg", name: "Editor" },
  clientId: "https://claude.ai/oauth/claude-code-client-metadata",
}

const callRoute = async (headers: Record<string, string>) => {
  const { req, res }: { req: NextApiRequest; res: NextApiResponse } =
    createMocks({ method: "POST", headers, body: {} })
  await handler(req, res)
  return res as NextApiResponse & {
    _getStatusCode: () => number
    _getHeaders: () => Record<string, string>
  }
}

describe("/api/mcp", () => {
  beforeEach(() => {
    vi.mocked(authenticateMcpToken).mockResolvedValue(null)
    vi.mocked(isMcpEnabledFor).mockResolvedValue(true)
  })

  it("rejects a foreign browser origin before reading the token", async () => {
    // Act
    const res = await callRoute({
      origin: "https://evil.example",
      authorization: "Bearer token",
    })

    // Assert
    expect(res._getStatusCode()).toBe(HTTP_FORBIDDEN)
    expect(authenticateMcpToken).not.toHaveBeenCalled()
  })

  it("challenges a request with no token, naming the metadata URL", async () => {
    // Act
    const res = await callRoute({})

    // Assert
    expect(res._getStatusCode()).toBe(HTTP_UNAUTHORIZED)
    expect(res._getHeaders()["www-authenticate"]).toBe(
      `Bearer resource_metadata="${getProtectedResourceMetadataUrl()}"`,
    )
  })

  it("reads the token whatever the scheme's case, and flags an invalid one", async () => {
    // Act
    const res = await callRoute({ authorization: "bearer  token" })

    // Assert
    expect(authenticateMcpToken).toHaveBeenCalledWith("token")
    expect(res._getStatusCode()).toBe(HTTP_UNAUTHORIZED)
    expect(res._getHeaders()["www-authenticate"]).toContain(
      'error="invalid_token"',
    )
  })

  it("refuses an officer the flag does not target", async () => {
    // Arrange
    vi.mocked(authenticateMcpToken).mockResolvedValue(PRINCIPAL)
    vi.mocked(isMcpEnabledFor).mockResolvedValue(false)

    // Act
    const res = await callRoute({ authorization: "Bearer token" })

    // Assert
    expect(res._getStatusCode()).toBe(HTTP_FORBIDDEN)
  })
})
