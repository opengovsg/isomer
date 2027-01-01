import { errors } from "openid-client"

import { singpassTrpcErrorCode } from "../singpass.observability"

// Mirrors the real production messages: `invalid_grant (An error has occurred.)`
// and `outgoing request timed out after 3500ms`.
const opError = (error: string) =>
  new errors.OPError({ error, error_description: "An error has occurred." })

describe("singpassTrpcErrorCode", () => {
  it("maps a Singpass request timeout to GATEWAY_TIMEOUT", () => {
    // Arrange / Act
    const error = new errors.RPError("outgoing request timed out after 3500ms")

    // Assert
    expect(singpassTrpcErrorCode(error)).toBe("GATEWAY_TIMEOUT")
  })

  it("maps invalid_grant (stale/reused code, user noise) to UNPROCESSABLE_CONTENT", () => {
    // Arrange / Act / Assert
    expect(singpassTrpcErrorCode(opError("invalid_grant"))).toBe(
      "UNPROCESSABLE_CONTENT",
    )
  })

  it.each([
    "server_error",
    "temporarily_unavailable",
    "upstream_dependency_error",
  ])("maps transient Singpass fault %s to SERVICE_UNAVAILABLE", (code) => {
    // Arrange / Act / Assert
    expect(singpassTrpcErrorCode(opError(code))).toBe("SERVICE_UNAVAILABLE")
  })

  it("maps a 5xx with no OAuth body ('expected 200 OK, got: 5xx') to SERVICE_UNAVAILABLE", () => {
    // Arrange / Act
    const error = new errors.OPError({
      error: "expected 200 OK, got: 503 Service Unavailable",
    })

    // Assert
    expect(singpassTrpcErrorCode(error)).toBe("SERVICE_UNAVAILABLE")
  })

  it.each(["ECONNRESET", "ENOTFOUND", "ETIMEDOUT"])(
    "maps a dropped/refused connection (%s) to SERVICE_UNAVAILABLE",
    (nodeCode) => {
      // Arrange / Act
      const error = Object.assign(new Error("socket hang up"), {
        code: nodeCode,
      })

      // Assert
      expect(singpassTrpcErrorCode(error)).toBe("SERVICE_UNAVAILABLE")
    },
  )

  it("keeps a 4xx with no OAuth body (our bad request) as INTERNAL_SERVER_ERROR", () => {
    // Arrange / Act
    const error = new errors.OPError({
      error: "expected 200 OK, got: 400 Bad Request",
    })

    // Assert
    expect(singpassTrpcErrorCode(error)).toBe("INTERNAL_SERVER_ERROR")
  })

  it.each(["invalid_client", "invalid_request", "unsupported_grant_type"])(
    "keeps actionable config failure %s as INTERNAL_SERVER_ERROR",
    (code) => {
      // Arrange / Act / Assert
      expect(singpassTrpcErrorCode(opError(code))).toBe("INTERNAL_SERVER_ERROR")
    },
  )

  it("keeps a non-timeout client error (e.g. PKCE) as INTERNAL_SERVER_ERROR", () => {
    // Arrange / Act
    const error = new errors.RPError("PKCE verification failed")

    // Assert
    expect(singpassTrpcErrorCode(error)).toBe("INTERNAL_SERVER_ERROR")
  })

  it("keeps an unknown error as INTERNAL_SERVER_ERROR", () => {
    // Arrange / Act / Assert
    expect(singpassTrpcErrorCode(new Error("boom"))).toBe(
      "INTERNAL_SERVER_ERROR",
    )
  })
})
