import type { IsomerSchema } from "@opengovsg/isomer-components"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { EditorDrawerProvider } from "~/contexts/EditorDrawerContext"
import { theme } from "~/theme"
import { ResourceType } from "~prisma/generated/generatedEnums"

import ComponentSelector from "./ComponentSelector"

const captureMock = vi.hoisted(() => vi.fn())

vi.mock("posthog-js", () => ({ default: { capture: captureMock } }))

// The block's hover card shows its picture with next/image, which reads
// `process` and so cannot load in a real browser. The picture is not under test.
vi.mock("next/image", () => ({ default: () => null }))

const CONTENT_PAGE: IsomerSchema = {
  page: { contentPageHeader: { summary: "", showThumbnail: false } },
  layout: "content",
  content: [],
  version: "0.1.0",
}

const renderSelector = () =>
  render(
    <ThemeProvider theme={theme}>
      <EditorDrawerProvider
        initialPageState={CONTENT_PAGE}
        type={ResourceType.Page}
        permalink="about-us"
        siteId={1}
        pageId={1}
        updatedAt={new Date()}
        title="About us"
      >
        <ComponentSelector />
      </EditorDrawerProvider>
    </ThemeProvider>,
  )

describe("ComponentSelector", () => {
  beforeEach(() => {
    captureMock.mockClear()
  })

  it("records which block was chosen, and on which layout", () => {
    // Arrange
    renderSelector()

    // Act
    fireEvent.click(screen.getByRole("button", { name: /Timeline/ }))

    // Assert
    expect(captureMock).toHaveBeenCalledTimes(1)
    expect(captureMock).toHaveBeenCalledWith(
      "block_added",
      expect.objectContaining({
        site_id: "1",
        block_type: "timeline",
        layout: "content",
      }),
    )
  })
})
