import type { AppRouter } from "~/server/modules/_app"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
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
  getFullPermalinkSchema,
} from "~/schemas/resource"
import { theme } from "~/theme"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { SelectDestinationPageModal } from "../components/SelectDestinationPageModal"

vi.mock("~/env.mjs", () => ({
  env: { NEXT_PUBLIC_APP_URL: "http://localhost:3000" },
}))

const trpc = await vi.hoisted(async () => {
  const { createTRPCReact } = await import("@trpc/react-query")
  return createTRPCReact<AppRouter>()
})
vi.mock("~/utils/trpc", () => ({ trpc }))

// Studio's default, so a path read at click time is still served from cache.
const STUDIO_STALE_TIME_MS = 10_000

describe("SelectDestinationPageModal", () => {
  afterEach(cleanup)

  const renderModal = () => {
    const site = [
      { id: "10", title: "Grants", permalink: "grants", parentId: null },
      { id: "11", title: "Schemes", permalink: "schemes", parentId: "10" },
      {
        id: "12",
        title: "Enterprise",
        permalink: "enterprise",
        parentId: "11",
      },
      { id: "20", title: "Support", permalink: "support", parentId: null },
    ].map((resource) => ({ ...resource, type: ResourceType.Folder }))

    const ancestryOf = (id: string): typeof site => {
      const resource = site.find((r) => r.id === id)
      if (!resource) {
        return []
      }
      return [
        ...(resource.parentId ? ancestryOf(resource.parentId) : []),
        resource,
      ]
    }

    const onSelect = vi.fn()
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: STUDIO_STALE_TIME_MS },
      },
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
                case "resource.getChildrenOf":
                  return respond({ items: [], nextOffset: null })
                case "resource.search": {
                  const { query } = op.input as { query: string }
                  return respond({
                    resources: site.filter((r) => r.title === query),
                    recentlyEdited: [],
                    totalCount: 1,
                    nextOffset: null,
                  })
                }
                case "resource.getBatchAncestryWithSelf": {
                  const { resourceIds } = getBatchAncestryWithSelfSchema.parse(
                    op.input,
                  )
                  return respond(resourceIds.map(ancestryOf))
                }
                case "resource.getWithFullPermalink": {
                  const { resourceId } = getFullPermalinkSchema.parse(op.input)
                  const stack = ancestryOf(String(resourceId))
                  if (stack.length === 0) {
                    return observer.error(new TRPCClientError("NOT_FOUND"))
                  }
                  return respond({
                    id: String(resourceId),
                    title: stack[stack.length - 1]?.title,
                    fullPermalink: stack.map((r) => r.permalink).join("/"),
                  })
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
            <SelectDestinationPageModal
              isOpen
              siteId={1}
              onClose={vi.fn()}
              onSelect={onSelect}
            />
          </ThemeProvider>
        </trpc.Provider>
      </QueryClientProvider>,
    )

    return { onSelect, site }
  }

  const selectSchemesFromSearch = async () => {
    fireEvent.change(screen.getByPlaceholderText(/Search pages/), {
      target: { value: "Schemes" },
    })
    const schemes = await screen.findByRole("button", {
      name: "Schemes /grants/schemes",
    })
    fireEvent.click(schemes)
    return schemes
  }

  it("submits the page's current path after it moved, even with Back in between", async () => {
    const { onSelect, site } = renderModal()
    const schemes = await selectSchemesFromSearch()
    fireEvent.click(schemes)
    fireEvent.click(
      await screen.findByRole("button", {
        name: 'Back to results for "Schemes"',
      }),
    )

    // Another editor moves /grants/schemes to /support/schemes.
    const moved = site.find((r) => r.id === "11")
    if (moved) {
      moved.parentId = "20"
    }
    fireEvent.click(screen.getByRole("button", { name: "Redirect here" }))

    await waitFor(() =>
      expect(onSelect).toHaveBeenCalledWith("/support/schemes"),
    )
  })

  it("keeps the modal open with an error when the page was deleted", async () => {
    const { onSelect, site } = renderModal()
    await selectSchemesFromSearch()

    site.splice(
      site.findIndex((r) => r.id === "11"),
      1,
    )
    fireEvent.click(screen.getByRole("button", { name: "Redirect here" }))

    const alert = await screen.findByRole("alert")
    expect(alert.textContent).toContain("We couldn't confirm this page")
    expect(onSelect).not.toHaveBeenCalled()
  })
})
