import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node"
import {
  authenticateMcpToken,
  isMcpEnabledFor,
} from "~/server/modules/mcp/mcp.auth"
import { getProtectedResourceMetadataUrl } from "~/server/modules/mcp/mcp.constants"
import { mcpRoute } from "~/server/modules/mcp/mcp.http"
import { createStudioMcpServer } from "~/server/modules/mcp/mcp.tools"
import { getBaseUrl } from "~/utils/getBaseUrl"

const HTTP_UNAUTHORIZED = 401
const HTTP_FORBIDDEN = 403
// Auth schemes are case-insensitive (RFC 9110 section 11.1).
const BEARER_TOKEN_PATTERN = /^Bearer\s+(\S+)$/i

export const config = {
  // Full page content travels in update_page; Next's 1 MB default is too small
  // for long pages.
  api: { bodyParser: { sizeLimit: "4mb" } },
}

// Stateless Streamable HTTP: a fresh server per POST, tools closed over the
// authenticated principal. one.gov.sg issues the tokens; Studio only verifies.
export default mcpRoute("POST", async (req, res) => {
  // MCP servers must reject browser requests from foreign origins.
  const origin = req.headers.origin
  if (origin !== undefined && origin !== new URL(getBaseUrl()).origin) {
    res.status(HTTP_FORBIDDEN).end()
    return
  }

  const token = req.headers.authorization?.match(BEARER_TOKEN_PATTERN)?.[1]
  const principal = token ? await authenticateMcpToken(token) : null

  if (!principal) {
    const challenge = [
      `resource_metadata="${getProtectedResourceMetadataUrl()}"`,
      ...(token ? ['error="invalid_token"'] : []),
    ].join(", ")
    res.setHeader("WWW-Authenticate", `Bearer ${challenge}`)
    res.status(HTTP_UNAUTHORIZED).end()
    return
  }

  if (!(await isMcpEnabledFor(principal.user.email))) {
    res.status(HTTP_FORBIDDEN).end()
    return
  }

  const server = createStudioMcpServer(principal)
  const transport = new NodeStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  })
  res.on("close", () => {
    void transport.close()
    void server.close()
  })

  await server.connect(transport)
  await transport.handleRequest(req, res, req.body)
})
