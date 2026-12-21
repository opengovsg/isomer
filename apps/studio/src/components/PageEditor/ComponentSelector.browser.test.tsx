import type { IsomerSchema } from "@opengovsg/isomer-components"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("next/image", () => ({
  default: () => null,
}))
import { EditorDrawerProvider } from "~/contexts/EditorDrawerContext"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { theme } from "~/theme"
import { ResourceType } from "~prisma/generated/generatedEnums"

import ComponentSelector from "./ComponentSelector"

const hiddenChildrenPages = {
  type: "childrenpages" as const,
  variant: "rows" as const,
  showSummary: true,
  showThumbnail: false,
  childrenPagesOrdering: [] as string[],
  isHidden: true,
}

const PAGE: IsomerSchema = {
  version: "0.1.0",
  layout: "content",
  page: { title: "Folder" },
  content: [hiddenChildrenPages],
}

const StateProbe = () => {
  const {
    addedBlockIndex,
    savedPageState,
    previewPageState,
    drawerState,
    currActiveIdx,
  } = useEditorDrawerContext()

  return (
    <div>
      <div data-testid="added-block-index">{String(addedBlockIndex)}</div>
      <div data-testid="saved-content">
        {JSON.stringify(savedPageState.content)}
      </div>
      <div data-testid="preview-content">
        {JSON.stringify(previewPageState.content)}
      </div>
      <div data-testid="drawer-state">{drawerState.state}</div>
      <div data-testid="active-index">{currActiveIdx}</div>
    </div>
  )
}

describe("ComponentSelector", () => {
  it("unhides an existing child-pages block without recording it as a new insert", () => {
    // Arrange
    render(
      <ThemeProvider theme={theme}>
        <EditorDrawerProvider
          initialPageState={PAGE}
          type={ResourceType.IndexPage}
          permalink="/folder"
          siteId={1}
          pageId={1}
          updatedAt={new Date()}
          title="Folder"
        >
          <StateProbe />
          <ComponentSelector />
        </EditorDrawerProvider>
      </ThemeProvider>,
    )

    // Act
    fireEvent.click(screen.getByRole("button", { name: /Child pages/ }))

    // Assert
    expect(screen.getByTestId("added-block-index").textContent).toBe("null")
    expect(screen.getByTestId("saved-content").textContent).toBe(
      JSON.stringify(PAGE.content),
    )
    expect(screen.getByTestId("preview-content").textContent).toBe(
      JSON.stringify([{ ...hiddenChildrenPages, isHidden: false }]),
    )
    expect(screen.getByTestId("drawer-state").textContent).toBe("complexEditor")
    expect(screen.getByTestId("active-index").textContent).toBe("0")
  })
})
