import { errors } from "openid-client"

/**
 * Stable log facets for Singpass login observability.
 *
 * FAPI 2.0 rolls out behind a feature flag while legacy login stays available.
 * We need to compare success and failure rates between flows during the ramp, and
 * to see where FAPI-only steps (PAR, DPoP, token exchange) fail when users drop off.
 *
 * `singpassFlow` pins legacy vs FAPI for the whole attempt (the callback must not
 * re-read the flag). `singpassStage` and `singpassOutcome` mark funnel steps so
 * authorization can succeed while callback still fails, and failures can be tied
 * to a stage without logging OAuth secrets.
 */

export const singpassErrorCode = (error: unknown): string | undefined => {
  if (error instanceof errors.OPError && typeof error.error === "string") {
    return error.error
  }
  return undefined
}

/**
 * Map a Singpass login failure to the tRPC error code we throw, so monitoring can
 * segment on the code instead of brittle message matching.
 *
 * INTERNAL_SERVER_ERROR (500) is reserved for *actionable* failures (our keys or
 * params, or an unknown error) and is what the Singpass on-call monitor pages on.
 * Expected user noise and transient Singpass/network faults get other codes so a
 * blip can't page:
 * - invalid_grant: stale/reused auth code, or the user idled past Singpass's 60s
 *   token-exchange window. User noise, not a system fault.
 * - server_error / temporarily_unavailable / upstream_dependency_error: Singpass is
 *   degraded. Retryable, not our bug.
 * - "outgoing request timed out": Singpass did not respond within 3500ms (an
 *   openid-client RPError). Transient.
 */
export type SingpassTrpcErrorCode =
  | "UNPROCESSABLE_CONTENT"
  | "SERVICE_UNAVAILABLE"
  | "GATEWAY_TIMEOUT"
  | "INTERNAL_SERVER_ERROR"

export const singpassTrpcErrorCode = (
  error: unknown,
): SingpassTrpcErrorCode => {
  if (
    error instanceof errors.RPError &&
    error.message.startsWith("outgoing request timed out")
  ) {
    return "GATEWAY_TIMEOUT"
  }

  switch (singpassErrorCode(error)) {
    case "invalid_grant":
      return "UNPROCESSABLE_CONTENT"
    case "server_error":
    case "temporarily_unavailable":
    case "upstream_dependency_error":
      return "SERVICE_UNAVAILABLE"
    default:
      return "INTERNAL_SERVER_ERROR"
  }
}

// openid-client errors can carry tokens or nonce values in fields and messages.
export const singpassTokenExchangeErrorCategory = (error: unknown): string => {
  const code = singpassErrorCode(error)
  if (code) {
    return code
  }

  if (error instanceof errors.RPError) return "oidc_client_error"
  if (error instanceof errors.OPError) return "oauth_provider_error"
  return "unexpected_error"
}

export const singpassLoginLogFields = ({
  useFapi,
  stage,
  outcome,
  ...extra
}: {
  useFapi: boolean
  stage: "authorization" | "par" | "token_exchange" | "callback"
  outcome?: "success" | "failure"
} & Record<string, unknown>) => ({
  singpassFlow: useFapi ? "fapi2" : "legacy",
  singpassStage: stage,
  ...(outcome === undefined ? {} : { singpassOutcome: outcome }),
  ...extra,
})

/** Human-readable `msg` prefix so @message grep matches `Singpass FAPI:` / `Singpass legacy:`. */
export const singpassLogMessage = ({
  useFapi,
  message,
}: {
  useFapi: boolean
  message: string
}): string => `Singpass ${useFapi ? "FAPI" : "legacy"}: ${message}`
