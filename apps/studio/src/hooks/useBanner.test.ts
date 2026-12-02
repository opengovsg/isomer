// @vitest-environment jsdom
import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

let featureValue: unknown = null
vi.mock("@growthbook/growthbook-react", () => ({
  useFeatureValue: () => featureValue,
}))

import { useBanner } from "./useBanner"

describe("useBanner", () => {
  beforeEach(() => {
    featureValue = null
  })

  it("returns a banner when the message is a string and the variant is known", () => {
    // Arrange
    featureValue = { message: "Hello **there**", variant: "info" }

    // Act
    const { result } = renderHook(() => useBanner())

    // Assert
    expect(result.current).toEqual({
      message: "Hello **there**",
      variant: "info",
    })
  })

  it("returns null when the message is not a string", () => {
    // Arrange
    featureValue = { message: { text: "Hello" }, variant: "warn" }

    // Act
    const { result } = renderHook(() => useBanner())

    // Assert
    expect(result.current).toBeNull()
  })

  it("returns null when the variant is not a banner variant", () => {
    // Arrange
    featureValue = { message: "Hello", variant: "nope" }

    // Act
    const { result } = renderHook(() => useBanner())

    // Assert
    expect(result.current).toBeNull()
  })

  it("returns null when the flag is missing", () => {
    // Arrange / Act
    const { result } = renderHook(() => useBanner())

    // Assert
    expect(result.current).toBeNull()
  })
})
