import { env } from "~/env.mjs"
import { getMcpResourceUrl } from "~/server/modules/mcp/mcp.constants"
import { mcpRoute } from "~/server/modules/mcp/mcp.http"

// RFC 9728 protected resource metadata, served at
// /.well-known/oauth-protected-resource/api/mcp via a rewrite. MCP hosts read
// it to find one.gov.sg, which issues the tokens.
export default mcpRoute("GET", (_req, res) => {
  res.json({
    resource: getMcpResourceUrl(),
    authorization_servers: [env.ONE_GOV_SG_ISSUER],
    bearer_methods_supported: ["header"],
    // offline_access lets the host refresh without signing in again.
    scopes_supported: ["openid", "email", "offline_access"],
    resource_name: "Isomer Studio",
  })
})
