// @vitest-environment jsdom
import { ThemeProvider } from "@opengovsg/design-system-react"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { theme } from "~/theme"

import { AiAccessPage } from "../components/AiAccessPage"

// The design-system dropdown virtualises its options, which never render in
// jsdom; a native select keeps the page's wiring testable.
vi.mock("@opengovsg/design-system-react", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  SingleSelect: ({
    name,
    value,
    items,
    onChange,
  }: {
    name: string
    value: string
    items: { value: string; label: string }[]
    onChange: (value: string) => void
  }) => (
    <select
      aria-labelledby={`${name}-label`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="" />
      {items.map((item) => (
        <option key={item.value} value={item.value}>
          {item.label}
        </option>
      ))}
    </select>
  ),
}))

const mutate = vi.fn()
const mutateAll = vi.fn()

vi.mock("~/utils/trpc", () => ({
  trpc: {
    useUtils: () => ({ mcp: { listGrants: { invalidate: vi.fn() } } }),
    mcp: {
      listGrants: {
        useQuery: () => ({
          isLoading: false,
          data: [
            { siteId: 7, name: "Rubber Ducky", role: "Editor", access: "none" },
            { siteId: 8, name: "Blue Whale", role: "Editor", access: "read" },
          ],
        }),
      },
      setGrant: {
        useMutation: () => ({ mutate, isPending: false }),
      },
      setAllGrants: {
        useMutation: () => ({ mutate: mutateAll, isPending: false }),
      },
    },
  },
}))

const renderPage = () =>
  render(
    <ThemeProvider theme={theme}>
      <AiAccessPage />
    </ThemeProvider>,
  )

const choose = (selectLabel: string, access: string) =>
  fireEvent.change(screen.getByRole("combobox", { name: selectLabel }), {
    target: { value: access },
  })

describe("AiAccessPage", () => {
  it("grants edit access to one site", () => {
    // Arrange
    renderPage()

    // Act
    choose("Rubber Ducky", "edit")

    // Assert
    expect(mutate).toHaveBeenCalledWith({ siteId: 7, access: "edit" })
  })

  it("sets every site at once", () => {
    // Arrange
    renderPage()

    // Act
    choose("Set access for all sites", "read")

    // Assert
    expect(mutateAll).toHaveBeenCalledWith({ access: "read" })
  })

  it("links back to the site list", () => {
    // Act
    renderPage()

    // Assert
    expect(
      screen.getByRole("link", { name: "Home" }).getAttribute("href"),
    ).toBe("/")
  })
})
