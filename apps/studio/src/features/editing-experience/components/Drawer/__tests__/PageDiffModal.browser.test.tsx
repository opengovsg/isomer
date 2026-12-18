import type { IsomerSchema } from "@opengovsg/isomer-components"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { act, render, screen, waitFor } from "@testing-library/react"
import { Suspense } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { EditorDrawerProvider } from "~/contexts/EditorDrawerContext"
import { theme } from "~/theme"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { PageDiffModal } from "../PageDiffModal"

const noop = vi.hoisted(() => vi.fn())

// Lets a test hold the site config query in a suspended state, simulating a
// cold React Query cache when the modal opens.
const siteConfigQuery = vi.hoisted(() => ({
  pending: null as Promise<void> | null,
}))

// Pulled in transitively (via the preview render chain) even though this
// test never calls `useRouter` directly — mocked for the same reason as in
// HistoryStateDrawer.browser.test.tsx: Vite's dependency pre-bundler needs to
// resolve the real "next/router" module unless it's mocked, and evaluating
// it in Vitest's real-browser (Chromium) mode throws ("process is not
// defined") since it isn't Next's own webpack build performing the usual
// `process.env.*` inlining.
vi.mock("next/router", () => ({
  useRouter: () => ({ query: {}, isReady: true }),
}))

vi.mock("~/utils/trpc", () => ({
  trpc: {
    site: {
      getLocalisedSitemap: {
        useSuspenseQuery: () => [
          {
            id: "root",
            title: "Home",
            permalink: "/",
            lastModified: "",
            layout: "homepage",
            summary: "",
            children: [],
          },
        ],
      },
      getConfig: {
        useSuspenseQuery: () => {
          // Throwing the pending promise is how a component suspends.
          // oxlint-disable-next-line typescript/only-throw-error
          if (siteConfigQuery.pending) throw siteConfigQuery.pending
          return [
            {
              siteName: "Isomer",
              theme: "isomer-next",
              isGovernment: true,
              url: "https://www.isomer.gov.sg",
              logoUrl: "/isomer-logo.svg",
            },
          ]
        },
      },
      getFooter: {
        useSuspenseQuery: () => [{ content: { siteNavItems: [] } }],
      },
      getNavbar: {
        useSuspenseQuery: () => [{ content: { items: [] } }],
      },
    },
  },
}))

vi.mock("~/hooks/useSiteThemeCssVars", () => ({
  useSiteThemeCssVars: () => ({}),
}))

// `PreviewWithCustomSitemap` pulls in `~/utils/generateAssetUrl`, which reads
// `~/env.mjs` at module-eval time. `env.mjs` accesses `process.env`, which
// isn't defined in Vitest's real-browser (Chromium) mode — unlike a real
// Next.js build, where these are statically inlined at compile time. Mocked
// here purely to avoid that test-environment gap, not because this test
// cares about asset URLs.
vi.mock("~/utils/generateAssetUrl", () => ({
  ASSETS_BASE_URL: "",
  generateAssetUrl: (url: string) => url,
}))

const PAGE: IsomerSchema = {
  page: { title: "About us", description: "About us" },
  layout: "content",
  content: [],
  version: "0.1.0",
}

const BEFORE_PAGE: IsomerSchema = {
  ...PAGE,
  content: [
    {
      type: "prose",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Old text" }] },
      ],
    },
  ],
}

const AFTER_PAGE: IsomerSchema = {
  ...PAGE,
  content: [
    {
      type: "prose",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "New text" }] },
      ],
    },
  ],
}

const renderModal = (isOpen: boolean) =>
  render(
    <Suspense fallback={null}>
      <ThemeProvider theme={theme}>
        <EditorDrawerProvider
          initialPageState={PAGE}
          type={ResourceType.Page}
          permalink="about-us"
          siteId={1}
          pageId={1}
          updatedAt={new Date()}
          title="About us"
        >
          <PageDiffModal
            isOpen={isOpen}
            onClose={noop}
            row={{
              id: "version-1",
              versionNum: 2,
              publishedAt: new Date("2026-01-01T00:00:00Z"),
              publisher: { email: "alice@example.com" },
              beforeContent: BEFORE_PAGE,
              afterContent: AFTER_PAGE,
            }}
          />
        </EditorDrawerProvider>
      </ThemeProvider>
    </Suspense>,
  )

// Note: queried by role "checkbox", not "switch" — the underlying
// `@opengovsg/design-system-react` `Switch` renders a native
// `<input type="checkbox">` (via Chakra's `useCheckbox`) with no way to
// override its ARIA role from the outside; any `role` prop passed to
// `<Switch>` lands on the wrapping `<label>` instead of the input itself.
// "checkbox" reflects its real accessible role.
describe("PageDiffModal", () => {
  afterEach(() => {
    siteConfigQuery.pending = null
  })

  it("does not render modal content when closed", () => {
    // Arrange / Act
    renderModal(false)

    // Assert
    expect(screen.queryByText("Changes in version 2")).toBeNull()
  })

  it("shows the change metadata and a highlight toggle when open", async () => {
    // Arrange
    renderModal(true)

    // Act
    await waitFor(() => {
      expect(screen.queryByText("Changes in version 2")).not.toBeNull()
    })

    // Assert
    expect(screen.queryByText("About us")).not.toBeNull()
    expect(
      screen.queryByRole("checkbox", { name: "Highlight changes" }),
    ).not.toBeNull()
  })

  it("shows one version at a time in overlay mode", async () => {
    // Arrange
    renderModal(true)
    const versionHeader = await screen.findByText("Changes in version 2")

    // Act
    const currentHeader = screen.getByText("Current Version")

    // Side by side by default: both versions and the separator show.
    // Assert
    expect(versionHeader).toBeVisible()
    expect(currentHeader).toBeVisible()
    expect(
      screen.getByRole("separator", { name: "Resize panes" }),
    ).toBeVisible()
    expect(screen.queryByRole("group", { name: "Version shown" })).toBeNull()
    expect(screen.getByRole("tab", { name: "Side by side" })).toHaveAttribute(
      "aria-selected",
      "true",
    )

    // Arrange
    const iframesBefore = Array.from(document.querySelectorAll("iframe"))

    screen.getByRole("tab", { name: "Overlay" }).click()

    // Act
    await waitFor(() => expect(currentHeader).not.toBeVisible())

    // Assert
    expect(screen.getByRole("tab", { name: "Overlay" })).toHaveAttribute(
      "aria-selected",
      "true",
    )
    expect(versionHeader).toBeVisible()
    expect(screen.queryByRole("separator", { name: "Resize panes" })).toBeNull()

    // Arrange
    screen.getByRole("button", { name: "Current" }).click()

    // Act
    await waitFor(() => expect(currentHeader).toBeVisible())

    // Assert
    expect(versionHeader).not.toBeVisible()
    // The same previews stay mounted, so the diff still has both documents.
    expect(Array.from(document.querySelectorAll("iframe"))).toEqual(
      iframesBefore,
    )
  })

  it("toggles highlight visibility on the rendered iframes", async () => {
    // Arrange
    renderModal(true)

    await waitFor(() => {
      expect(document.querySelectorAll("iframe")).toHaveLength(2)
    })

    // Re-queried fresh each time rather than captured once: right after
    // mount, the iframe's `srcdoc` document may still be parsing, so
    // grabbing `contentDocument.body` too early can capture a reference
    // from before `<body>` exists (an async load-timing race, not a
    // per-render reload — the iframe/document/srcdoc are otherwise stable
    // across re-renders). Re-querying avoids relying on that timing.
    const getBodies = () =>
      Array.from(document.querySelectorAll("iframe")).map(
        (f) => f.contentDocument?.body,
      )

    // Act
    const toggle = screen.getByRole("checkbox", { name: "Highlight changes" })

    // Default is on (per the approved design: highlights are on by default).
    // Assert
    expect(toggle).toBeChecked()

    // `setHighlightsVisible` toggles this class on each iframe's body —
    // check it directly rather than only the switch's own `checked`
    // property, so this test fails if the wiring to `setHighlightsVisible`
    // is ever broken or removed.
    // Arrange
    await waitFor(() => {
      expect(
        getBodies().every((b) => !b?.classList.contains("isomer-diff-hidden")),
      ).toBe(true)
    })

    // Act
    toggle.click()

    // Assert
    expect(toggle).not.toBeChecked()
    await waitFor(() => {
      expect(
        getBodies().every((b) => b?.classList.contains("isomer-diff-hidden")),
      ).toBe(true)
    })
  })

  it("highlights changes when the site queries resolve after opening", async () => {
    // Arrange / Act / Assert
    let resolveSiteConfig = () => {}
    siteConfigQuery.pending = new Promise<void>((resolve) => {
      resolveSiteConfig = () => {
        siteConfigQuery.pending = null
        resolve()
      }
    })

    renderModal(true)

    // Keep the queries pending long enough for any already-mounted iframe to
    // load and hand its document to `useDomDiff`.
    await new Promise((resolve) => setTimeout(resolve, 500))

    await act(async () => {
      resolveSiteConfig()
      await siteConfigQuery.pending
    })

    // The diff must run against the rendered pages, not a loading skeleton
    // that was in the iframes before the queries resolved.
    await waitFor(() => {
      const frames = Array.from(document.querySelectorAll("iframe"))
      expect(frames).toHaveLength(2)
      expect(
        frames.every((f) =>
          f.contentDocument?.querySelector(".isomer-diff-highlight"),
        ),
      ).toBe(true)
    })
  })
})
