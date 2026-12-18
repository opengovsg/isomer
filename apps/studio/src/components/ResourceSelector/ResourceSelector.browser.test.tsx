import type { AppRouter } from "~/server/modules/_app"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { TRPCClientError } from "@trpc/client"
import { observable } from "@trpc/server/observable"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
  getBatchAncestryWithSelfSchema,
  getChildrenSchema,
  MAX_BATCH_RESOURCE_IDS,
} from "~/schemas/resource"
import { theme } from "~/theme"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { ResourceSelector } from "./ResourceSelector"

vi.mock("~/env.mjs", () => ({
  env: { NEXT_PUBLIC_APP_URL: "http://localhost:3000" },
}))

// Keep the real tRPC/React Query lifecycle, with an in-memory transport.
const trpc = await vi.hoisted(async () => {
  const { createTRPCReact } = await import("@trpc/react-query")
  return createTRPCReact<AppRouter>()
})
vi.mock("~/utils/trpc", () => ({ trpc }))

describe("ResourceSelector ancestry recovery", () => {
  afterEach(cleanup)

  it.each(["link", "move"] as const)(
    "retries a failed page of %s destinations and restores the complete list",
    async (interactionType) => {
      const items = Array.from(
        { length: MAX_BATCH_RESOURCE_IDS + 1 },
        (_, i) => ({
          id: String(i + 1),
          title: `Folder ${i + 1}`,
          permalink: `folder-${i + 1}`,
          type: ResourceType.Folder,
          parentId: null,
        }),
      )
      const failedId = String(items.length)
      const ancestryRequests: string[][] = []
      let shouldFail = true
      const retryResponse = Promise.withResolvers<void>()
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } },
      })
      const client = trpc.createClient({
        links: [
          () =>
            ({ op }) =>
              observable((observer) => {
                const respond = (data: unknown) => {
                  observer.next({ result: { data } })
                  observer.complete()
                }
                switch (op.path) {
                  case "page.getRootPage":
                    respond({ id: "root" })
                    break
                  case "resource.getAncestryStack":
                    respond([])
                    break
                  case "resource.getNestedFolderChildrenOf":
                    respond({ items: [] })
                    break
                  case "resource.search":
                    respond({
                      resources: [],
                      recentlyEdited: [],
                      totalCount: 0,
                      nextOffset: null,
                    })
                    break
                  case "resource.getChildrenOf":
                  case "resource.getFolderChildrenOf": {
                    const { cursor, limit } = getChildrenSchema.parse(op.input)
                    respond({
                      items: items.slice(cursor, cursor + limit),
                      nextOffset:
                        cursor + limit < items.length ? cursor + limit : null,
                    })
                    break
                  }
                  case "resource.getBatchAncestryWithSelf": {
                    const { resourceIds } =
                      getBatchAncestryWithSelfSchema.parse(op.input)
                    ancestryRequests.push(resourceIds)
                    const stacks = items
                      .filter((item) => resourceIds.includes(item.id))
                      .map((item) => [item])
                    if (!resourceIds.includes(failedId)) {
                      respond(stacks)
                    } else if (shouldFail) {
                      observer.error(
                        new TRPCClientError("Ancestry request failed"),
                      )
                    } else {
                      void retryResponse.promise.then(() => respond(stacks))
                    }
                    break
                  }
                  default:
                    observer.error(
                      new TRPCClientError(`Unexpected query: ${op.path}`),
                    )
                }
              }),
        ],
      })

      const { container, unmount } = render(
        <QueryClientProvider client={queryClient}>
          <trpc.Provider client={client} queryClient={queryClient}>
            <ThemeProvider theme={theme}>
              <ResourceSelector
                siteId={1}
                interactionType={interactionType}
                onChange={vi.fn()}
              />
            </ThemeProvider>
          </trpc.Provider>
        </QueryClientProvider>,
      )

      await screen.findByRole("button", { name: "Folder 1 /folder-1" })
      fireEvent.click(screen.getByRole("button", { name: "Load more" }))

      const alert = await screen.findByRole("alert")
      expect(alert.textContent).toContain(
        "We couldn't load your pages and folders.",
      )
      expect(container.querySelector(".chakra-skeleton")).toBeNull()
      expect(
        screen.queryByRole("button", { name: "Folder 1 /folder-1" }),
      ).toBeNull()
      expect(screen.queryByRole("button", { name: "Load more" })).toBeNull()

      shouldFail = false
      fireEvent.click(screen.getByRole("button", { name: "Retry" }))
      await waitFor(() =>
        expect(
          ancestryRequests.filter((ids) => ids.includes(failedId)),
        ).toHaveLength(2),
      )
      expect(
        screen.queryByRole("button", {
          name: `Folder ${failedId} /folder-${failedId}`,
        }),
      ).toBeNull()

      retryResponse.resolve()
      await screen.findByRole("button", {
        name: `Folder ${failedId} /folder-${failedId}`,
      })
      expect(screen.getAllByRole("button", { name: /^Folder / })).toHaveLength(
        items.length,
      )
      expect(screen.queryByRole("alert")).toBeNull()
      expect(screen.queryByRole("button", { name: "Retry" })).toBeNull()
      expect(ancestryRequests.filter((ids) => ids.includes("1"))).toHaveLength(
        1,
      )

      unmount()
      queryClient.clear()
    },
  )
})

describe("ResourceSelector search", () => {
  afterEach(cleanup)

  const resources = [
    { id: "10", title: "Grants", permalink: "grants", parentId: null },
    { id: "11", title: "Schemes", permalink: "schemes", parentId: "10" },
    { id: "12", title: "Enterprise", permalink: "enterprise", parentId: "11" },
    { id: "13", title: "Overview", permalink: "overview", parentId: "12" },
    { id: "20", title: "About us", permalink: "about-us", parentId: null },
    { id: "21", title: "Overview", permalink: "overview", parentId: "20" },
    { id: "30", title: "Resources", permalink: "resources", parentId: null },
    {
      id: "31",
      title: "Reports",
      permalink: "corporate-reports",
      parentId: "30",
    },
    {
      id: "32",
      title: "Annual reports",
      permalink: "annual-reports-and-financial-statements",
      parentId: "31",
    },
    {
      id: "33",
      title: "FY2025",
      permalink: "financial-year-2025",
      parentId: "32",
    },
    { id: "34", title: "Overview", permalink: "overview", parentId: "33" },
  ].map((resource) => ({
    ...resource,
    type: ["13", "21", "34"].includes(resource.id)
      ? ResourceType.Page
      : ResourceType.Folder,
  }))

  const ancestryOf = (id: string): typeof resources => {
    const resource = resources.find((r) => r.id === id)
    if (!resource) {
      return []
    }
    return [
      ...(resource.parentId ? ancestryOf(resource.parentId) : []),
      resource,
    ]
  }

  const renderSelector = (
    searchResultIds: Record<string, string[]>,
    interactionType: "link" | "move" = "link",
  ) => {
    const onChange = vi.fn()
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    })
    const client = trpc.createClient({
      links: [
        () =>
          ({ op }) =>
            observable((observer) => {
              const respond = (data: unknown) => {
                observer.next({ result: { data } })
                observer.complete()
              }
              switch (op.path) {
                case "page.getRootPage":
                  return respond({ id: "root" })
                case "resource.getAncestryStack":
                  return respond([])
                case "resource.getNestedFolderChildrenOf":
                  return respond({ items: [] })
                case "resource.search": {
                  const { query } = op.input as { query: string }
                  const ids = searchResultIds[query] ?? []
                  return respond({
                    resources: resources.filter((r) => ids.includes(r.id)),
                    recentlyEdited: [],
                    totalCount: ids.length,
                    nextOffset: null,
                  })
                }
                case "resource.getChildrenOf":
                case "resource.getFolderChildrenOf": {
                  const { resourceId } = getChildrenSchema.parse(op.input)
                  const isFoldersOnly =
                    op.path === "resource.getFolderChildrenOf"
                  return respond({
                    items: resources.filter(
                      (r) =>
                        r.parentId === (resourceId?.toString() ?? null) &&
                        (!isFoldersOnly || r.type === ResourceType.Folder),
                    ),
                    nextOffset: null,
                  })
                }
                case "resource.getBatchAncestryWithSelf": {
                  const { resourceIds } = getBatchAncestryWithSelfSchema.parse(
                    op.input,
                  )
                  return respond(resourceIds.map(ancestryOf))
                }
                default:
                  observer.error(
                    new TRPCClientError(`Unexpected query: ${op.path}`),
                  )
              }
            }),
      ],
    })

    render(
      <QueryClientProvider client={queryClient}>
        <trpc.Provider client={client} queryClient={queryClient}>
          <ThemeProvider theme={theme}>
            <ResourceSelector
              siteId={1}
              interactionType={interactionType}
              onChange={onChange}
            />
          </ThemeProvider>
        </trpc.Provider>
      </QueryClientProvider>,
    )

    const searchInput = screen.getByPlaceholderText(/Search pages/)
    const search = (query: string) =>
      fireEvent.change(searchInput, { target: { value: query } })

    return { onChange, searchInput, search }
  }

  it("shows the full path of same-titled results and selects in place", async () => {
    const { onChange, searchInput, search } = renderSelector({
      overview: ["13", "21"],
    })

    search("overview")
    const enterpriseOverview = await screen.findByRole("button", {
      name: "Overview /grants/schemes/enterprise/overview",
    })
    fireEvent.click(enterpriseOverview)

    expect(onChange).toHaveBeenLastCalledWith(
      "13",
      "grants/schemes/enterprise/overview",
    )
    expect((searchInput as HTMLInputElement).value).toBe("overview")
    expect(
      screen
        .getByRole("button", {
          name: "Overview /grants/schemes/enterprise/overview",
        })
        .hasAttribute("data-selected"),
    ).toBe(true)
    expect(
      screen.getByRole("button", { name: "Overview /about-us/overview" }),
    ).toBeTruthy()
  })

  it("cuts the middle of long paths and shows the full path on focus", async () => {
    const { search } = renderSelector({ overview: ["34"] })

    search("overview")
    const row = await screen.findByRole("button", {
      name: "Overview /resources/…/financial-year-2025/overview",
    })
    act(() => row.focus())

    const tooltip = await screen.findByRole("tooltip")
    expect(tooltip.textContent).toBe(
      "/resources/corporate-reports/annual-reports-and-financial-statements/financial-year-2025/overview",
    )
    // Anchored below the row, not at the viewport's top-left.
    await waitFor(() =>
      expect(tooltip.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        row.getBoundingClientRect().bottom,
      ),
    )
  })

  const openSchemesFromSearch = async (search: (query: string) => void) => {
    search("schemes")
    const schemes = await screen.findByRole("button", {
      name: "Schemes /grants/schemes",
    })
    fireEvent.click(schemes)
    fireEvent.click(schemes)
    await screen.findByRole("button", {
      name: "Enterprise /grants/schemes/enterprise",
    })
  }

  it("returns to the search results from a folder opened from search", async () => {
    const { onChange, search } = renderSelector({ schemes: ["11"] })
    await openSchemesFromSearch(search)

    fireEvent.click(
      screen.getByRole("button", { name: 'Back to results for "schemes"' }),
    )

    const backToSchemes = await screen.findByRole("button", {
      name: "Schemes /grants/schemes",
    })
    expect(backToSchemes.hasAttribute("data-selected")).toBe(true)
    // Opening the folder and going Back must not select it again.
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenLastCalledWith("11", "grants/schemes")
  })

  it("replaces an opened folder with new results and keeps the pick after clearing", async () => {
    const { search } = renderSelector({
      schemes: ["11"],
      overview: ["13", "21"],
    })
    await openSchemesFromSearch(search)

    search("overview")
    const aboutUsOverview = await screen.findByRole("button", {
      name: "Overview /about-us/overview",
    })
    expect(
      screen.queryByRole("button", { name: /^Back to results/ }),
    ).toBeNull()
    expect(
      screen.queryByRole("button", {
        name: "Enterprise /grants/schemes/enterprise",
      }),
    ).toBeNull()
    fireEvent.click(aboutUsOverview)

    search("")
    await screen.findByRole("button", { name: "Back to parent folder" })
    const pickedOverview = await screen.findByRole("button", {
      name: "Overview /about-us/overview",
    })
    expect(pickedOverview.hasAttribute("data-selected")).toBe(true)
  })

  it("keeps a pick made inside the opened folder after Back and clearing", async () => {
    const { onChange, search } = renderSelector({ schemes: ["11"] })
    await openSchemesFromSearch(search)

    fireEvent.click(
      screen.getByRole("button", {
        name: "Enterprise /grants/schemes/enterprise",
      }),
    )
    fireEvent.click(
      screen.getByRole("button", { name: 'Back to results for "schemes"' }),
    )
    const schemes = await screen.findByRole("button", {
      name: "Schemes /grants/schemes",
    })
    expect(schemes.hasAttribute("data-selected")).toBe(false)

    search("")
    const enterprise = await screen.findByRole("button", {
      name: "Enterprise /grants/schemes/enterprise",
    })
    expect(enterprise.hasAttribute("data-selected")).toBe(true)
    expect(onChange).toHaveBeenLastCalledWith("12", "grants/schemes/enterprise")
  })

  it("reports the highlighted folder as the Move destination after Back", async () => {
    const { onChange, search } = renderSelector({ grants: ["10"] }, "move")

    search("grants")
    // Grants is also a top-level row before the debounced search lands.
    await screen.findByText('1 result with "grants" in title')
    const grants = screen.getByRole("button", { name: "Grants /grants" })
    fireEvent.click(grants)
    fireEvent.click(grants)
    fireEvent.click(
      await screen.findByRole("button", { name: "Schemes /grants/schemes" }),
    )
    fireEvent.click(
      await screen.findByRole("button", { name: "Schemes /grants/schemes" }),
    )
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Enterprise /grants/schemes/enterprise",
      }),
    )

    fireEvent.click(
      screen.getByRole("button", { name: "Back to parent folder" }),
    )
    fireEvent.click(
      await screen.findByRole("button", {
        name: 'Back to results for "grants"',
      }),
    )

    const backToGrants = await screen.findByRole("button", {
      name: "Grants /grants",
    })
    expect(backToGrants.hasAttribute("data-selected")).toBe(true)
    expect(onChange).toHaveBeenLastCalledWith("10", "grants")
  })
})
