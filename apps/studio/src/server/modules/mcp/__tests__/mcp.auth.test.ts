import type { JWTPayload } from "jose"
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose"
import { resetTables } from "tests/integration/helpers/db"
import { setupUser, setUpWhitelist } from "tests/integration/helpers/seed"
import { env } from "~/env.mjs"
import { IS_MCP_ENABLED_FEATURE_KEY } from "~/lib/growthbook"
import { createOfflineGrowthBook } from "~/lib/growthbookOffline"

import type { User } from "../../database"
import { db } from "../../database"
import { authenticateMcpToken, isMcpEnabledFor } from "../mcp.auth"
import { getMcpResourceUrl } from "../mcp.constants"

const KID = "test-key"
const CLIENT_ID = "https://claude.ai/oauth/claude-code-client-metadata"
const USERINFO_AUDIENCE = "https://one.gov.sg/api/auth/oauth2/userinfo"

describe("mcp.auth", async () => {
  const { privateKey, publicKey } = await generateKeyPair("RS256")
  const keys = createLocalJWKSet({
    keys: [{ ...(await exportJWK(publicKey)), kid: KID, alg: "RS256" }],
  })
  let user: User

  const sign = (
    claims: JWTPayload = {},
    {
      typ = "at+jwt",
      expiresIn = "1h",
      issuer = env.ONE_GOV_SG_ISSUER,
      // one.gov.sg also lists its userinfo endpoint in `aud`.
      audience = [getMcpResourceUrl(), USERINFO_AUDIENCE],
    }: {
      typ?: string
      expiresIn?: string
      issuer?: string
      audience?: string[]
    } = {},
  ) =>
    new SignJWT({ client_id: CLIENT_ID, sid: "session-1", ...claims })
      .setProtectedHeader({ alg: "RS256", typ, kid: KID })
      .setIssuer(issuer)
      .setSubject(user.email)
      .setAudience(audience)
      .setIssuedAt()
      .setExpirationTime(expiresIn)
      .sign(privateKey)

  beforeEach(async () => {
    await resetTables("User", "Whitelist")
    user = await setupUser({ email: "editor@open.gov.sg", isDeleted: false })
    await setUpWhitelist({ email: user.email })
  })

  it("resolves a valid token to the user", async () => {
    // Act
    const principal = await authenticateMcpToken(await sign(), keys)

    // Assert
    expect(principal).toMatchObject({
      user: { id: user.id },
      clientId: CLIENT_ID,
      sessionId: "session-1",
    })
  })

  it.each([
    [
      "another audience",
      () => sign({}, { audience: ["https://elsewhere.gov.sg/mcp"] }),
    ],
    ["another issuer", () => sign({}, { issuer: "https://evil.example" })],
    ["an id_token", () => sign({}, { typ: "JWT" })],
    ["an expired token", () => sign({}, { expiresIn: "-1m" })],
    ["no client_id", () => sign({ client_id: undefined })],
  ])("rejects %s", async (_, makeToken) => {
    // Act
    const principal = await authenticateMcpToken(await makeToken(), keys)

    // Assert
    expect(principal).toBeNull()
  })

  it("rejects a deleted user", async () => {
    // Arrange
    const token = await sign()
    await db
      .updateTable("User")
      .set({ deletedAt: new Date() })
      .where("id", "=", user.id)
      .execute()

    // Act
    const principal = await authenticateMcpToken(token, keys)

    // Assert
    expect(principal).toBeNull()
  })

  it("follows the flag's targeting rules on the officer's email", async () => {
    // Arrange
    const targeting = () => {
      const gb = createOfflineGrowthBook()
      gb.setFeatures({
        [IS_MCP_ENABLED_FEATURE_KEY]: {
          defaultValue: false,
          rules: [{ condition: { email: user.email }, force: true }],
        },
      })
      return Promise.resolve(gb)
    }

    // Act
    const forPilot = await isMcpEnabledFor(user.email, targeting)
    const forOthers = await isMcpEnabledFor("other@open.gov.sg", targeting)

    // Assert
    expect(forPilot).toBe(true)
    expect(forOthers).toBe(false)
  })
})
