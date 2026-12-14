import { getBaseUrl } from "~/utils/getBaseUrl"

export const MCP_RESOURCE_PATH = "/api/mcp"

// one.gov.sg puts this exact URL in the access token's `aud`, so it must match
// the resource registered in the one.gov.sg developer portal.
export const getMcpResourceUrl = () =>
  new URL(MCP_RESOURCE_PATH, new URL(getBaseUrl()).origin).href

export const getProtectedResourceMetadataUrl = () =>
  new URL(
    `/.well-known/oauth-protected-resource${MCP_RESOURCE_PATH}`,
    new URL(getBaseUrl()).origin,
  ).href
