import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useBanner } from "../useBanner"

const featureValue = vi.hoisted(() => ({ current: null as unknown }))
vi.mock("@growthbook/growthbook-react", () => ({
  useFeatureValue: () => featureValue.current,
}))
vi.mock("~/lib/growthbook", () => ({
  BANNER_FEATURE_KEY: "isomer-next-banner",
}))

describe("useBanner", () => {
  beforeEach(() => {
    featureValue.current = null
  })

  it("returns a banner when the message is a string and the variant is known", () => {
    // Arrange
    featureValue.current = { message: "Hello **there**", variant: "info" }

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
    featureValue.current = { message: { text: "Hello" }, variant: "warn" }

    // Act
    const { result } = renderHook(() => useBanner())

    // Assert
    expect(result.current).toBeNull()
  })

  it("returns null when the variant is not a banner variant", () => {
    // Arrange
    featureValue.current = { message: "Hello", variant: "nope" }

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
