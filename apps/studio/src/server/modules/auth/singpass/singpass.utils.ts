import type { TokenSet } from "openid-client"

// FAPI 2.0 ID tokens put the user UUID in `sub` directly.
const BARE_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const extractUuid = (tokens: TokenSet) => {
  if (!tokens.id_token) {
    // No ID token happens when there is an error in communicating with Singpass
    return undefined
  }

  const { sub } = tokens.claims()
  if (!BARE_UUID.test(sub)) {
    return undefined
  }

  return sub
}
