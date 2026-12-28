import type { IsomerSchema } from "@opengovsg/isomer-components"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { act, render, waitFor } from "@testing-library/react"
import { createStore, Provider } from "jotai"
import { describe, expect, it, vi } from "vitest"
import { EditorDrawerProvider } from "~/contexts/EditorDrawerContext"
import {
  flashBlockIndexAtom,
  hoveredBlockIndexAtom,
  previewIframeDocumentAtom,
} from "~/features/editing-experience/atoms"
import { theme } from "~/theme"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { EditPagePreview } from "../EditPagePreview"
import { ViewportProvider } from "../ViewportProvider"

vi.mock("next/router", () => ({
  // `isReady` lets ~/components/Suspense render past its fallback.
  useRouter: () => ({ isReady: true, query: { pageId: "1", siteId: "1" } }),
}))

vi.mock("~/utils/trpc", () => ({
  trpc: {
    site: {
      getLocalisedSitemap: { useSuspenseQuery: () => [{}] },
      getTheme: { useSuspenseQuery: () => [null] },
    },
  },
}))

vi.mock("../PreviewWithCustomSitemap", () => ({
  default: () => <div>Preview content</div>,
}))

const PAGE: IsomerSchema = {
  version: "0.1.0",
  layout: "content",
  page: { title: "Test page" },
  content: [{ type: "prose", content: [] }],
}

const renderPreview = (store: ReturnType<typeof createStore>) =>
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <EditorDrawerProvider
          initialPageState={PAGE}
          type={ResourceType.Page}
          permalink="/test-page"
          siteId={1}
          pageId={1}
          updatedAt={new Date()}
          title="Test page"
        >
          <ViewportProvider>
            <EditPagePreview />
          </ViewportProvider>
        </EditorDrawerProvider>
      </ThemeProvider>
    </Provider>,
  )

describe("EditPagePreview", () => {
  it("stores the preview iframe's document once the iframe mounts", async () => {
    // Arrange
    const store = createStore()

    // Act
    renderPreview(store)

    // Assert
    await waitFor(() => {
      const iframeDocument = store.get(previewIframeDocumentAtom)
      expect(iframeDocument).not.toBeNull()
      expect(iframeDocument).not.toBe(document)
    })
  })

  it("clears the hover, flash and iframe document state when it unmounts", async () => {
    // Arrange
    const store = createStore()
    const { unmount } = renderPreview(store)
    await waitFor(() => {
      expect(store.get(previewIframeDocumentAtom)).not.toBeNull()
    })
    act(() => {
      store.set(hoveredBlockIndexAtom, 0)
      store.set(flashBlockIndexAtom, 0)
    })

    // Act
    unmount()

    // Assert
    expect(store.get(hoveredBlockIndexAtom)).toBeNull()
    expect(store.get(flashBlockIndexAtom)).toBeNull()
    expect(store.get(previewIframeDocumentAtom)).toBeNull()
  })
})
