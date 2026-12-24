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
const captureSiteEventMock = vi.hoisted(() => vi.fn())
// When set, the mocked save succeeds and runs the page's onSuccess handler.
const saveSucceeds = vi.hoisted(() => ({ current: false }))

vi.mock("next/router", () => ({
  useRouter: () => ({ query: { siteId: "1" }, pathname: "", events: {} }),
}))
vi.mock("~/hooks/useNavigationEffect", () => ({ useNavigationEffect: noop }))
vi.mock("~/templates/layouts/SiteSettingsLayout", () => ({
  SiteSettingsLayout: noop,
}))
vi.mock("~/components/AuthWrappers", () => ({ PermissionsBoundary: noop }))
vi.mock("~/lib/posthogCapture", () => ({
  captureSiteEvent: captureSiteEventMock,
}))
vi.mock("~/features/permissions", () => ({
  Can: ({ children }: PropsWithChildren) => children,
}))
vi.mock("../TableOfContentsPreview", () => ({
  TableOfContentsPreview: () => null,
}))
vi.mock("~/utils/trpc", () => ({
  trpc: {
    useUtils: () => ({
      site: {
        getTableOfContents: { invalidate: noop },
        getConfig: { invalidate: noop },
      },
    }),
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
        useMutation: (options: {
          onSuccess?: (
            data: unknown,
            variables: { siteId: number; display: TableOfContentsDisplay },
          ) => unknown
        }) => ({
          // Real tRPC calls onSuccess with the variables passed to mutate.
          mutate: (variables: {
            siteId: number
            display: TableOfContentsDisplay
          }) => {
            if (saveSucceeds.current) void options.onSuccess?.(null, variables)
          },
          isPending: false,
        }),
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
    saveSucceeds.current = false
    captureSiteEventMock.mockClear()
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

  it("records the published choice only once the admin confirms", () => {
    // Arrange
    saveSucceeds.current = true
    render(page())
    fireEvent.click(getRadio(/bar/i))

    // Act — Publish opens the confirmation, which names the pages affected.
    fireEvent.click(getPublish())
    expect(captureSiteEventMock).not.toHaveBeenCalledWith(
      "table_of_contents_display_saved",
      expect.anything(),
      expect.anything(),
    )
    fireEvent.click(screen.getByRole("button", { name: "Publish to 3 pages" }))

    // Assert
    expect(captureSiteEventMock).toHaveBeenCalledWith(
      "table_of_contents_display_saved",
      1,
      { display: "bar" },
    )
  })
})
