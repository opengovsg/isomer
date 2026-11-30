import {
  calculateJwkThumbprint,
  exportJWK,
  generateKeyPair,
  type JWK,
} from "jose"
import { generators, Issuer } from "openid-client"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import {
  createEphemeralDpopKey,
  installDpopHeader,
  pushFapiAuthorizationRequest,
} from "~/server/modules/auth/singpass/singpass.fapi"

import { startFapiStub } from "./fapi-stub"

const REDIRECT_URI = "http://127.0.0.1:3000/sign-in/singpass/callback"
const CLIENT_ID = "some-client-id"

describe("fapi stub", () => {
  let issuer: string
  let close: () => Promise<void>
  let encryptionPrivateJwk: JWK
  let signingPrivateJwk: JWK

  beforeAll(async () => {
    const encryption = await generateKeyPair("ECDH-ES+A256KW", {
      extractable: true,
    })
    encryptionPrivateJwk = await exportJWK(encryption.privateKey)
    encryptionPrivateJwk.use = "enc"
    encryptionPrivateJwk.alg = "ECDH-ES+A256KW"
    encryptionPrivateJwk.kid =
      await calculateJwkThumbprint(encryptionPrivateJwk)
    const encryptionPublicJwk = { ...encryptionPrivateJwk }
    delete encryptionPublicJwk.d

    const signing = await generateKeyPair("ES512", { extractable: true })
    signingPrivateJwk = await exportJWK(signing.privateKey)
    signingPrivateJwk.use = "sig"
    signingPrivateJwk.alg = "ES512"
    signingPrivateJwk.kid = await calculateJwkThumbprint(signingPrivateJwk)

    const stub = await startFapiStub({
      encryptionJwk: async () => encryptionPublicJwk,
    })
    issuer = stub.issuer
    close = stub.close
  })

  afterAll(async () => {
    await close()
  })

  it("completes PAR, login, and an encrypted ID token openid-client accepts", async () => {
    // Arrange
    const discovered = await Issuer.discover(issuer)
    const client = new discovered.FAPI2Client(
      {
        client_id: CLIENT_ID,
        response_types: ["code"],
        token_endpoint_auth_method: "private_key_jwt",
        id_token_signed_response_alg: "ES256",
        id_token_encrypted_response_alg: "ECDH-ES+A256KW",
        id_token_encrypted_response_enc: "A256CBC-HS512",
        dpop_bound_access_tokens: true,
      },
      { keys: [signingPrivateJwk, encryptionPrivateJwk] },
    )
    installDpopHeader(client)
    const { privateKey } = await createEphemeralDpopKey()
    const codeVerifier = generators.codeVerifier()
    const codeChallenge = generators.codeChallenge(codeVerifier)
    const nonce = generators.nonce()
    const state = generators.state()
    const uuid = "11111111-1111-4111-8111-111111111111"

    // Act
    const authorizationUrl = await pushFapiAuthorizationRequest({
      client,
      clientId: CLIENT_ID,
      privateKey,
      parameters: {
        redirect_uri: REDIRECT_URI,
        response_type: "code",
        scope: "openid",
        code_challenge_method: "S256",
        code_challenge: codeChallenge,
        nonce,
        state,
        authentication_context_type: "APP_AUTHENTICATION_DEFAULT",
      },
    })
    const requestUri = new URL(authorizationUrl).searchParams.get("request_uri")
    const login = await fetch(`${issuer}/auth`, {
      method: "POST",
      redirect: "manual",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        uuid,
        request_uri: requestUri ?? "",
      }),
    })
    const location = login.headers.get("location")
    const callback = location ? new URL(location) : undefined
    const tokens = await client.callback(
      REDIRECT_URI,
      {
        code: callback?.searchParams.get("code") ?? "",
        state: callback?.searchParams.get("state") ?? "",
        iss: callback?.searchParams.get("iss") ?? "",
      },
      { code_verifier: codeVerifier, nonce, state },
      { DPoP: privateKey },
    )

    // Assert
    expect(login.status).toBe(302)
    expect(callback?.searchParams.get("iss")).toBe(issuer)
    expect(tokens.claims().sub).toBe(uuid)
  })
})
