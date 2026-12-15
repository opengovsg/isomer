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
  it("sends only the search terms of a pasted URL, without its parameters", async () => {
    // Arrange
    const { result } = renderHook(() =>
      useSearchQuery({ siteId: "1", resourceTypes: [ResourceType.Page] }),
    )

    // Act
    act(() => {
      result.current.setSearchValue(
        "https://www.agency.gov.sg/circulars/dc24-01?token=secret#top",
      )
    })

    // Assert
    await waitFor(() => {
      expect(useInfiniteQuery).toHaveBeenLastCalledWith(
        expect.objectContaining({ query: "dc24-01" }),
        expect.anything(),
      )
    })
  })
})
