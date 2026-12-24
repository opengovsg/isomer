import { renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { RoleType } from "~prisma/generated/generatedEnums"

import { useCanUsePolyglot } from "../useCanUsePolyglot"

const useQuery = vi.hoisted(() => vi.fn())
vi.mock("~/utils/trpc", () => ({
  trpc: { resource: { getRolesFor: { useQuery } } },
}))

describe("Polyglot sidebar visibility", () => {
  it.each([
    { role: RoleType.Admin, visible: true },
    { role: RoleType.Publisher, visible: true },
    { role: RoleType.Editor, visible: false },
    { role: undefined, visible: false },
  ])("returns $visible for role $role", ({ role, visible }) => {
    // Arrange
    useQuery.mockReturnValue({ data: role ? [{ role }] : undefined })

    // Act
    const { result } = renderHook(() => useCanUsePolyglot(5))

    // Assert
    expect(useQuery).toHaveBeenCalledWith({ siteId: 5, resourceId: null })
    expect(result.current).toBe(visible)
  })
})
