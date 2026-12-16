import type { TableOfContentsDisplay } from "@opengovsg/isomer-components"
import type { PropsWithChildren } from "react"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import TableOfContentsSettingsPage from "~/pages/sites/[siteId]/settings/table-of-contents"
import { theme } from "~/theme"

// The saved setting the server returns; tests change it to stand in for
// another admin publishing.
const saved = vi.hoisted(() => ({ display: "box" as TableOfContentsDisplay }))
const noop = vi.hoisted(() => vi.fn())

vi.mock("next/router", () => ({
  useRouter: () => ({ query: { siteId: "1" }, pathname: "", events: {} }),
}))
vi.mock("~/hooks/useNavigationEffect", () => ({ useNavigationEffect: noop }))
vi.mock("~/templates/layouts/SiteSettingsLayout", () => ({
  SiteSettingsLayout: noop,
}))
vi.mock("~/components/AuthWrappers", () => ({ PermissionsBoundary: noop }))
vi.mock("~/lib/posthogCapture", () => ({ captureSiteEvent: noop }))
vi.mock("~/features/permissions", () => ({
  Can: ({ children }: PropsWithChildren) => children,
}))
vi.mock("../TableOfContentsPreview", () => ({
  TableOfContentsPreview: () => null,
}))
vi.mock("~/utils/trpc", () => ({
  trpc: {
    useUtils: () => ({}),
    site: {
      getTableOfContents: {
        useSuspenseQuery: () => [
          {
            display: saved.display,
            pageCount: 3,
            typicalPage: null,
            longestPage: null,
          },
        ],
      },
      setTableOfContents: {
        useMutation: () => ({ mutate: noop, isPending: false }),
      },
    },
  },
}))

const page = () => (
  <ThemeProvider theme={theme}>
    <TableOfContentsSettingsPage />
  </ThemeProvider>
)
const getRadio = (name: RegExp) =>
  screen.getByRole<HTMLInputElement>("radio", { name })
const getPublish = () =>
  screen.getByRole<HTMLButtonElement>("button", { name: "Publish" })

describe("Table of contents settings page", () => {
  beforeEach(() => {
    saved.display = "box"
  })

  it("follows the saved setting when another admin publishes", () => {
    // Arrange
    const { rerender } = render(page())
    expect(getRadio(/box/i).checked).toBe(true)

    // Act
    saved.display = "bar"
    rerender(page())

    // Assert
    expect(getRadio(/bar/i).checked).toBe(true)
    expect(getPublish().disabled).toBe(true)
  })

  it("allows publishing only while the choice differs from the saved one", () => {
    // Arrange
    render(page())
    expect(getPublish().disabled).toBe(true)

    // Act
    fireEvent.click(getRadio(/bar/i))

    // Assert
    expect(getRadio(/bar/i).checked).toBe(true)
    expect(getPublish().disabled).toBe(false)
  })
})
