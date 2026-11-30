import type { JWK } from "jose"
import {
  calculateJwkThumbprint,
  CompactEncrypt,
  exportJWK,
  generateKeyPair,
  importJWK,
  SignJWT,
} from "jose"
import { createHash, randomBytes, randomUUID } from "node:crypto"
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http"

// Local stand-in for the Singpass FAPI 2.0 issuer. Mockpass 4.5.1 only
// speaks the legacy OIDC redirect, and its FAPI build encrypts ID tokens
// with A256GCM and omits `iss`, so it cannot complete Studio's callback.
// E2E points SINGPASS_FAPI_ISSUER_ENDPOINT here instead of staging.

interface ParRequest {
  redirectUri: string
  clientId: string
  nonce: string
  state: string
  codeChallenge: string
}

interface AuthCode {
  uuid: string
  clientId: string
  nonce: string
  codeChallenge: string
}

const readBody = async (request: IncomingMessage): Promise<string> => {
  const chunks: Buffer[] = []
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  return Buffer.concat(chunks).toString("utf8")
}

const sendJson = (
  response: ServerResponse,
  status: number,
  body: Record<string, unknown>,
) => {
  response.writeHead(status, { "content-type": "application/json" })
  response.end(JSON.stringify(body))
}

const sendText = (response: ServerResponse, status: number, body: string) => {
  response.writeHead(status, { "content-type": "text/plain; charset=utf-8" })
  response.end(body)
}

const escapeAttribute = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")

export const startFapiStub = async ({
  port = 0,
  pathname = "/fapi",
  encryptionJwk,
}: {
  port?: number
  pathname?: string
  encryptionJwk: () => Promise<JWK>
}): Promise<{ issuer: string; close: () => Promise<void> }> => {
  const basePath = pathname.endsWith("/") ? pathname.slice(0, -1) : pathname
  const { privateKey, publicKey } = await generateKeyPair("ES256", {
    extractable: true,
  })
  const signingJwk = await exportJWK(publicKey)
  signingJwk.alg = "ES256"
  signingJwk.use = "sig"
  signingJwk.kid = await calculateJwkThumbprint(signingJwk)

  const parRequests = new Map<string, ParRequest>()
  const authCodes = new Map<string, AuthCode>()
  let cachedEncryptionJwk: JWK | undefined

  const loadEncryptionJwk = async (): Promise<JWK> => {
    cachedEncryptionJwk ??= await encryptionJwk()
    return cachedEncryptionJwk
  }

  const issuerBox: { issuer: string } = { issuer: "" }

  const server: Server = createServer(async (request, response) => {
    try {
      await route(request, response)
    } catch (error) {
      const message = error instanceof Error ? error.message : "FAPI stub error"
      sendText(response, 500, message)
    }
  })

  const route = async (request: IncomingMessage, response: ServerResponse) => {
    const issuer = issuerBox.issuer
    const url = new URL(request.url ?? "/", issuer)
    const { pathname: requestPath } = url

    if (
      request.method === "GET" &&
      requestPath === `${basePath}/.well-known/openid-configuration`
    ) {
      sendJson(response, 200, {
        issuer,
        authorization_endpoint: `${issuer}/auth`,
        pushed_authorization_request_endpoint: `${issuer}/par`,
        token_endpoint: `${issuer}/token`,
        jwks_uri: `${issuer}/jwks`,
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code"],
        subject_types_supported: ["public"],
        scopes_supported: ["openid"],
        code_challenge_methods_supported: ["S256"],
        id_token_signing_alg_values_supported: ["ES256"],
        id_token_encryption_alg_values_supported: ["ECDH-ES+A256KW"],
        id_token_encryption_enc_values_supported: ["A256CBC-HS512"],
        token_endpoint_auth_methods_supported: ["private_key_jwt"],
        // Studio's test signing key is P-521 (ES512). openid-client rejects
        // the client when that alg is missing from discovery.
        token_endpoint_auth_signing_alg_values_supported: ["ES256", "ES512"],
        authorization_response_iss_parameter_supported: true,
      })
      return
    }

    if (request.method === "GET" && requestPath === `${basePath}/jwks`) {
      sendJson(response, 200, { keys: [signingJwk] })
      return
    }

    if (request.method === "POST" && requestPath === `${basePath}/par`) {
      const form = new URLSearchParams(await readBody(request))
      const redirectUri = form.get("redirect_uri")
      const clientId = form.get("client_id")
      const nonce = form.get("nonce")
      const state = form.get("state")
      const codeChallenge = form.get("code_challenge")
      if (!redirectUri || !clientId || !nonce || !state || !codeChallenge) {
        sendJson(response, 400, { error: "invalid_request" })
        return
      }
      const requestUri = `urn:ietf:params:oauth:request_uri:${randomUUID()}`
      parRequests.set(requestUri, {
        redirectUri,
        clientId,
        nonce,
        state,
        codeChallenge,
      })
      // openid-client only accepts PAR responses with HTTP 201.
      sendJson(response, 201, { request_uri: requestUri, expires_in: 60 })
      return
    }

    if (request.method === "GET" && requestPath === `${basePath}/auth`) {
      const requestUri = url.searchParams.get("request_uri")
      if (!requestUri || !parRequests.has(requestUri)) {
        sendText(response, 400, "Unknown authorization request")
        return
      }
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" })
      response.end(`<!doctype html>
<html>
  <body>
    <form method="post" action="${basePath}/auth">
      <label for="uuid">uuid</label>
      <input id="uuid" name="uuid" />
      <input type="hidden" name="request_uri" value="${escapeAttribute(requestUri)}" />
      <button type="submit">Login</button>
    </form>
  </body>
</html>`)
      return
    }

    if (request.method === "POST" && requestPath === `${basePath}/auth`) {
      const form = new URLSearchParams(await readBody(request))
      const requestUri = form.get("request_uri")
      const uuid = form.get("uuid")
      const parRequest = requestUri ? parRequests.get(requestUri) : undefined
      if (!parRequest || !uuid) {
        sendText(response, 400, "Unknown authorization request")
        return
      }
      const code = randomBytes(32).toString("base64url")
      authCodes.set(code, {
        uuid,
        clientId: parRequest.clientId,
        nonce: parRequest.nonce,
        codeChallenge: parRequest.codeChallenge,
      })
      const redirect = new URL(parRequest.redirectUri)
      redirect.searchParams.set("code", code)
      redirect.searchParams.set("state", parRequest.state)
      redirect.searchParams.set("iss", issuer)
      response.writeHead(302, { location: redirect.href })
      response.end()
      return
    }

    if (request.method === "POST" && requestPath === `${basePath}/token`) {
      const form = new URLSearchParams(await readBody(request))
      const code = form.get("code")
      const codeVerifier = form.get("code_verifier")
      const authCode = code ? authCodes.get(code) : undefined
      if (!authCode || !codeVerifier) {
        sendJson(response, 400, { error: "invalid_grant" })
        return
      }
      const challenge = createHash("sha256")
        .update(codeVerifier)
        .digest("base64url")
      if (challenge !== authCode.codeChallenge) {
        sendJson(response, 400, { error: "invalid_grant" })
        return
      }
      authCodes.delete(code)

      const signed = await new SignJWT({ nonce: authCode.nonce })
        .setProtectedHeader({ alg: "ES256", kid: signingJwk.kid, typ: "JWT" })
        .setIssuer(issuer)
        .setSubject(authCode.uuid)
        .setAudience(authCode.clientId)
        .setIssuedAt()
        .setExpirationTime("10m")
        .sign(privateKey)

      const encJwk = await loadEncryptionJwk()
      const encKey = await importJWK(encJwk, "ECDH-ES+A256KW")
      const idToken = await new CompactEncrypt(new TextEncoder().encode(signed))
        .setProtectedHeader({
          alg: "ECDH-ES+A256KW",
          enc: "A256CBC-HS512",
          ...(typeof encJwk.kid === "string" ? { kid: encJwk.kid } : {}),
          cty: "JWT",
        })
        .encrypt(encKey)

      sendJson(response, 200, {
        access_token: randomBytes(32).toString("base64url"),
        token_type: "DPoP",
        expires_in: 600,
        id_token: idToken,
      })
      return
    }

    sendText(response, 404, "Not found")
  }

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject)
    server.listen(port, "127.0.0.1", () => {
      server.off("error", reject)
      resolve()
    })
  })

  const address = server.address()
  if (!address || typeof address === "string") {
    throw new Error("FAPI stub failed to bind")
  }
  issuerBox.issuer = `http://127.0.0.1:${address.port}${basePath}`

  return {
    issuer: issuerBox.issuer,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      }),
  }
}
