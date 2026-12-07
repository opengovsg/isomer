import type { JWTVerifyGetKey } from "jose"
import { createRemoteJWKSet, jwtVerify } from "jose"
import { z } from "zod"
import { env } from "~/env.mjs"
import { IS_MCP_ENABLED_FEATURE_KEY } from "~/lib/growthbook"
import { createGrowthBookContext } from "~/server/context"

import { db } from "../database"
import { defaultUserSelect } from "../me/me.select"
import { isEmailWhitelisted } from "../whitelist/whitelist.service"
import { getMcpResourceUrl } from "./mcp.constants"

// RFC 9068 access tokens, as one.gov.sg issues them for registered MCP
// resources.
const ACCESS_TOKEN_TYPE = "at+jwt"
const ACCESS_TOKEN_ALGORITHM = "RS256"

const discoverySchema = z.object({ jwks_uri: z.url() })

let remoteJwks: JWTVerifyGetKey | undefined

// Discovery owns the JWKS location (one.gov.sg integration guide). Cached for
// the process; jose refreshes the keys themselves on an unknown `kid`.
const getOneGovSgJwks: JWTVerifyGetKey = async (header, token) => {
  if (!remoteJwks) {
    const response = await fetch(
      `${env.ONE_GOV_SG_ISSUER}/.well-known/openid-configuration`,
    )
    const { jwks_uri } = discoverySchema.parse(await response.json())
    remoteJwks = createRemoteJWKSet(new URL(jwks_uri))
  }
  return remoteJwks(header, token)
}

const accessTokenClaimsSchema = z.object({
  sub: z.string().min(1),
  client_id: z.string().min(1),
  sid: z.string().optional(),
})

export interface McpPrincipal {
  user: { id: string; email: string; name: string }
  // The MCP host, e.g. Claude Code's client metadata URL.
  clientId: string
  // one.gov.sg's central session, for correlating a host's calls in audit.
  sessionId?: string
}

/**
 * Verifies a one.gov.sg MCP access token and resolves it to the Studio user.
 * Returns null for anything that should get a 401.
 */
export const authenticateMcpToken = async (
  token: string,
  keys: JWTVerifyGetKey = getOneGovSgJwks,
): Promise<McpPrincipal | null> => {
  let claims: z.infer<typeof accessTokenClaimsSchema>
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: env.ONE_GOV_SG_ISSUER,
      // Matches when the resource is any entry of the `aud` array.
      audience: getMcpResourceUrl(),
      typ: ACCESS_TOKEN_TYPE,
      algorithms: [ACCESS_TOKEN_ALGORITHM],
      requiredClaims: ["exp", "sub"],
    })
    claims = accessTokenClaimsSchema.parse(payload)
  } catch {
    return null
  }

  // `sub` is the officer's normalised email, as with web login.
  const email = claims.sub.trim().toLowerCase()
  const user = await db
    .selectFrom("User")
    .where("email", "=", email)
    .where("deletedAt", "is", null)
    .select(defaultUserSelect)
    .executeTakeFirst()

  // MCP sign-in never provisions users, unlike web login.
  if (!user || !(await isEmailWhitelisted(user.email))) {
    return null
  }

  return {
    user: { id: user.id, email: user.email, name: user.name },
    clientId: claims.client_id,
    sessionId: claims.sid,
  }
}

/**
 * Whether the MCP flag is on for this officer. Checked after the token is
 * verified, because targeting rules match on email.
 */
export const isMcpEnabledFor = async (
  email: string,
  createGrowthBook = createGrowthBookContext,
): Promise<boolean> => {
  const gb = await createGrowthBook()
  try {
    await gb.setAttributes({ email })
    return gb.getFeatureValue(IS_MCP_ENABLED_FEATURE_KEY, false)
  } finally {
    gb.destroy()
  }
}
