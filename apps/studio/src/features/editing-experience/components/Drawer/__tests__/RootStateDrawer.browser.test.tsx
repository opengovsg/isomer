import type * as DesignSystemReact from "@opengovsg/design-system-react"
import type { IsomerSchema } from "@opengovsg/isomer-components"
import type { ResourceAbility } from "~/server/modules/permissions/permissions.type"
import { AbilityBuilder, createMongoAbility } from "@casl/ability"
import { AbilityProvider } from "@casl/react"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { render, screen, fireEvent } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { EditorDrawerProvider } from "~/contexts/EditorDrawerContext"
import { buildPermissionsForResource } from "~/server/modules/permissions/permissions.util"
import { theme } from "~/theme"
import { ResourceType, RoleType } from "~prisma/generated/generatedEnums"

import RootStateDrawer from "../RootStateDrawer"

const noop = vi.hoisted(() => vi.fn())
const toastMock = vi.hoisted(() => vi.fn())
// When set, the mocked updatePageBlob mutation fails with this error.
const saveError = vi.hoisted(() => ({ current: null as Error | null }))

vi.mock("@opengovsg/design-system-react", async (importOriginal) => {
  const actual = await importOriginal<typeof DesignSystemReact>()
  return { ...actual, useToast: () => toastMock }
})

vi.mock("next/router", () => ({
  useRouter: () => ({ query: { pageId: "1", siteId: "1" } }),
}))

// next/link reads `process.env` when it loads, which the browser runner does
// not define. Give it an empty one before any import runs.
vi.hoisted(() => {
  ;(globalThis as { process?: unknown }).process ??= { env: {} }
})

vi.mock("posthog-js", () => ({ default: { capture: noop } }))

vi.mock("~/hooks/useIsUserIsomerAdmin", () => ({
  useIsUserIsomerAdmin: () => ({ isAdmin: false, isLoading: false }),
}))

vi.mock("~/utils/trpc", () => ({
  trpc: {
    page: {
      readPage: {
        useSuspenseQuery: () => [{ scheduledAt: null }],
      },
      reorderBlock: {
        useMutation: () => ({ mutate: noop }),
      },
      updatePageBlob: {
        useMutation: (options: { onError?: (e: Error) => void }) => ({
          // Real tRPC routes a failure to the mutation-level onError handler.
          mutate: () => {
            if (saveError.current) options.onError?.(saveError.current)
          },
          isPending: false,
        }),
      },
    },
    useUtils: () => ({
      page: {
        readPage: { invalidate: noop },
        readPageAndBlob: { invalidate: noop },
      },
      collection: {
        countFilterUsage: { invalidate: noop },
      },
    }),
  },
}))

const SEARCH_PAGE: IsomerSchema = {
  page: { title: "Search", description: "Search results" },
  layout: "search",
  content: [],
  version: "0.1.0",
}

const CONTENT_PAGE: IsomerSchema = {
  page: { title: "About us", description: "About us" },
  layout: "content",
  content: [],
  version: "0.1.0",
}

const withSectionHeadings = (...headings: string[]): IsomerSchema => ({
  ...CONTENT_PAGE,
  content: [
    {
      type: "prose",
      content: headings.map((text) => ({
        type: "heading",
        attrs: { level: 2, id: text },
        content: [{ type: "text", text }],
      })),
    },
  ],
})

// The real permission rules, built as PermissionsProvider builds them.
const abilityFor = (role: RoleType) => {
  const builder = new AbilityBuilder<ResourceAbility>(createMongoAbility)
  buildPermissionsForResource(role, builder)
  return builder.build({ detectSubjectType: () => "Resource" })
}

const renderDrawer = ({
  pageState,
  permalink,
  title,
  type = ResourceType.Page,
  role = RoleType.Admin,
}: {
  pageState: IsomerSchema
  permalink: string
  title: string
  type?: ResourceType
  role?: RoleType
}) =>
  render(
    <ThemeProvider theme={theme}>
      <AbilityProvider value={abilityFor(role)}>
        <EditorDrawerProvider
          initialPageState={pageState}
          type={type}
          permalink={permalink}
          siteId={1}
          pageId={1}
          updatedAt={new Date()}
          title={title}
        >
          <RootStateDrawer />
        </EditorDrawerProvider>
      </AbilityProvider>
    </ThemeProvider>,
  )

describe("RootStateDrawer", () => {
  beforeEach(() => {
    toastMock.mockClear()
    saveError.current = null
  })

  it("does not allow adding blocks on the system Search page", () => {
    // Arrange / Act
    renderDrawer({
      pageState: SEARCH_PAGE,
      permalink: "search",
      title: "Search",
    })

    // Assert
    expect(screen.queryByRole("button", { name: "Add block" })).toBeNull()
    expect(screen.queryByRole("button", { name: "Add a new block" })).toBeNull()
    expect(screen.queryByText("Custom blocks")).toBeNull()
  })

  it("allows adding blocks on a regular content page", () => {
    // Arrange / Act
    renderDrawer({
      pageState: CONTENT_PAGE,
      permalink: "about-us",
      title: "About us",
    })

    // Assert
    expect(screen.queryByRole("button", { name: "Add block" })).not.toBeNull()
    expect(screen.queryByText("Custom blocks")).not.toBeNull()
  })

  it("links admins to the table of contents setting when the page has one", () => {
    // Arrange / Act
    renderDrawer({
      pageState: withSectionHeadings("Who can apply", "How to apply"),
      permalink: "about-us",
      title: "About us",
    })

    // Assert
    expect(
      screen
        .getByRole("link", {
          name: "Change table of contents in Site settings",
        })
        .getAttribute("href"),
    ).toBe("/sites/1/settings/table-of-contents")
  })

  it.each([RoleType.Editor, RoleType.Publisher])(
    "hides the table of contents link from a %s, who cannot publish it",
    (role) => {
      // Arrange / Act
      renderDrawer({
        pageState: withSectionHeadings("Who can apply", "How to apply"),
        permalink: "about-us",
        title: "About us",
        role,
      })

      // Assert
      expect(screen.queryByText("Custom blocks")).not.toBeNull()
      expect(
        screen.queryByRole("link", {
          name: "Change table of contents in Site settings",
        }),
      ).toBeNull()
    },
  )

  it("hides the table of contents link when the page has fewer than 2 entries", () => {
    // Arrange / Act
    renderDrawer({
      pageState: withSectionHeadings("Only one heading"),
      permalink: "about-us",
      title: "About us",
    })

    // Assert
    expect(
      screen.queryByRole("link", {
        name: "Change table of contents in Site settings",
      }),
    ).toBeNull()
  })

  it("records when the block picker is opened", () => {
    // Arrange
    renderDrawer({
      pageState: CONTENT_PAGE,
      permalink: "about-us",
      title: "About us",
    })

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Add block" }))

    // Assert
    expect(noop).toHaveBeenCalledWith(
      "block_picker_opened",
      expect.objectContaining({ site_id: "1", layout: "content" }),
    )
  })

  it("shows an error toast when saving the index-page conversion fails", () => {
    // Arrange — an IndexPage with a custom layout shows the conversion
    // infobox; drive the real preview → accept → save path.
    saveError.current = new Error("network down")
    renderDrawer({
      pageState: CONTENT_PAGE,
      permalink: "about-us",
      title: "About us",
      type: ResourceType.IndexPage,
    })
    fireEvent.click(
      screen.getByRole("button", { name: "Preview what this looks like" }),
    )
    fireEvent.click(screen.getByRole("button", { name: "Accept this change" }))

    // Act — confirming runs handleSaveConversionToIndexPage; the mocked
    // save fails and must surface an error toast instead of failing silent.
    fireEvent.click(screen.getByRole("button", { name: "Accept changes" }))

    // Assert
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Failed to convert page",
        description: "network down",
        status: "error",
      }),
    )
  })
})
