import type { IsomerSchema } from "@opengovsg/isomer-components"
import type { PropsWithChildren } from "react"
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { EditorDrawerProvider } from "~/contexts/EditorDrawerContext"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { ResourceType } from "~prisma/generated/generatedEnums"

const PAGE: IsomerSchema = {
  version: "0.1.0",
  layout: "content",
  page: { title: "Test page" },
  content: [
    { type: "prose", content: [] },
    { type: "prose", content: [] },
  ],
}

const SHORTER_PAGE: IsomerSchema = {
  ...PAGE,
  content: [{ type: "prose", content: [] }],
}

const Wrapper = ({ children }: PropsWithChildren) => (
  <EditorDrawerProvider
    initialPageState={PAGE}
    type={ResourceType.Page}
    permalink="/test-page"
    siteId={1}
    pageId={1}
    updatedAt={new Date()}
    title="Test page"
  >
    {children}
  </EditorDrawerProvider>
)

describe("commitPreviewBlock", () => {
  it("applies the next page and the destination block in one render", () => {
    // Arrange
    const frames: Array<{ index: number; length: number; drawer: string }> = []
    const { result } = renderHook(
      () => {
        const drawer = useEditorDrawerContext()
        frames.push({
          index: drawer.currActiveIdx,
          length: drawer.previewPageState.content.length,
          drawer: drawer.drawerState.state,
        })
        return drawer
      },
      { wrapper: Wrapper },
    )
    act(() => {
      result.current.setCurrActiveIdx(1)
      result.current.setDrawerState({ state: "nativeEditor" })
    })
    frames.length = 0

    // Act
    act(() => {
      result.current.commitPreviewBlock({
        pageState: SHORTER_PAGE,
        index: 0,
        drawerState: { state: "nativeEditor" },
      })
    })

    // Assert
    expect(frames.length).toBeGreaterThan(0)
    expect(
      frames.every(
        (frame) =>
          frame.index === 0 &&
          frame.length === 1 &&
          frame.drawer === "nativeEditor",
      ),
    ).toBe(true)
    expect(result.current.currActiveIdx).toBe(0)
    expect(result.current.previewPageState.content).toHaveLength(1)
    expect(result.current.drawerState).toEqual({ state: "nativeEditor" })
  })
})
