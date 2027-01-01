import { act, renderHook, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { useSearchQuery } from "../useSearchQuery"

const useInfiniteQuery = vi.hoisted(() =>
  vi.fn(() => ({ data: undefined, isLoading: false })),
)
vi.mock("~/utils/trpc", () => ({
  trpc: { resource: { search: { useInfiniteQuery } } },
}))

describe("useSearchQuery", () => {
  it.each([
    "https://www.agency.gov.sg/circulars/dc24-01?token=secret#top",
    "www.agency.gov.sg/circulars/dc24-01?token=secret#top",
  ])("sends a pasted URL's path without its parameters: %s", async (url) => {
    // Arrange
    const { result } = renderHook(() =>
      useSearchQuery({ siteId: "1", resourceTypes: [ResourceType.Page] }),
    )

    // Act
    act(() => {
      result.current.setSearchValue(url)
    })

    // Assert
    await waitFor(() => {
      expect(useInfiniteQuery).toHaveBeenLastCalledWith(
        expect.objectContaining({ query: "/circulars/dc24-01" }),
        expect.anything(),
      )
    })
  })
})
