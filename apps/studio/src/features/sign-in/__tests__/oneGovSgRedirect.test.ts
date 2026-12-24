import { describe, expect, it } from "vitest"

import { oneGovSgFailurePath, oneGovSgSignInError } from "../oneGovSgRedirect"

describe("oneGovSgFailurePath", () => {
  it("maps UNAUTHORIZED to the access-denied error", () => {
    // Arrange / Act / Assert
    expect(oneGovSgFailurePath("UNAUTHORIZED")).toBe(
      "/sign-in?oneGovSgError=unauthorized",
    )
  })

  it("maps every other failure to the generic error", () => {
    // Arrange / Act / Assert
    expect(oneGovSgFailurePath("INTERNAL_SERVER_ERROR")).toBe(
      "/sign-in?oneGovSgError=failed",
    )
    expect(oneGovSgFailurePath()).toBe("/sign-in?oneGovSgError=failed")
  })
})

describe("oneGovSgSignInError", () => {
  it("round-trips the failure path values", () => {
    // Arrange / Act / Assert
    expect(oneGovSgSignInError("unauthorized")).toBe("unauthorized")
    expect(oneGovSgSignInError("failed")).toBe("oneGovSgFailed")
  })

  it("ignores anything else", () => {
    // Arrange / Act / Assert
    expect(oneGovSgSignInError(undefined)).toBeUndefined()
    expect(oneGovSgSignInError("<script>")).toBeUndefined()
    expect(oneGovSgSignInError(["failed"])).toBeUndefined()
  })
})
