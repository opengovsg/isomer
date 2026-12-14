import type { IsomerSchema } from "@opengovsg/isomer-components"
import type { PropsWithChildren } from "react"
import { CONTENT_BLOCK_INDEX_ATTR } from "@opengovsg/isomer-components"
import { act, renderHook } from "@testing-library/react"
import { createStore, Provider } from "jotai"
import { afterEach, describe, expect, it, vi } from "vitest"
import { EditorDrawerProvider } from "~/contexts/EditorDrawerContext"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import {
  flashBlockIndexAtom,
  previewIframeDocumentAtom,
} from "~/features/editing-experience/atoms"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { useSelectBlock } from "../useSelectBlock"

const BASE_PAGE: IsomerSchema = {
  version: "0.1.0",
  layout: "content",
  page: { title: "Test page" },
  content: [
    { type: "prose", content: [] },
    { type: "prose", content: [] },
  ],
}

const createWrapper = (store: ReturnType<typeof createStore>) => {
  const Wrapper = ({ children }: PropsWithChildren) => (
    <Provider store={store}>
      <EditorDrawerProvider
        initialPageState={BASE_PAGE}
        type={ResourceType.Page}
        permalink="/test-page"
        siteId={1}
        pageId={1}
        updatedAt={new Date()}
        title="Test page"
      >
        {children}
      </EditorDrawerProvider>
    </Provider>
  )
  return Wrapper
}

const useSelectBlockWithContext = () => ({
  selectBlock: useSelectBlock(),
  drawer: useEditorDrawerContext(),
})

describe("useSelectBlock", () => {
  let blockEl: HTMLDivElement | null = null

  afterEach(() => {
    blockEl?.remove()
    blockEl = null
  })

  it("scrolls the target block to the center of the preview by default", () => {
    // Arrange
    blockEl = document.createElement("div")
    blockEl.setAttribute(CONTENT_BLOCK_INDEX_ATTR, "1")
    document.body.appendChild(blockEl)
    const scrollIntoViewSpy = vi.spyOn(blockEl, "scrollIntoView")

    const store = createStore()
    store.set(previewIframeDocumentAtom, document)
    const { result } = renderHook(() => useSelectBlockWithContext(), {
      wrapper: createWrapper(store),
    })

    // Act
    act(() => {
      result.current.selectBlock(1, { state: "nativeEditor" })
    })

    // Assert
    expect(result.current.drawer.currActiveIdx).toBe(1)
    expect(result.current.drawer.drawerState).toEqual({
      state: "nativeEditor",
    })
    expect(store.get(flashBlockIndexAtom)).toBe(1)
    expect(scrollIntoViewSpy).toHaveBeenCalledTimes(1)
    expect(scrollIntoViewSpy).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "center",
    })
  })

  it("does not scroll when scrollIntoView is false", () => {
    // Arrange
    blockEl = document.createElement("div")
    blockEl.setAttribute(CONTENT_BLOCK_INDEX_ATTR, "1")
    document.body.appendChild(blockEl)
    const scrollIntoViewSpy = vi.spyOn(blockEl, "scrollIntoView")

    const store = createStore()
    store.set(previewIframeDocumentAtom, document)
    const { result } = renderHook(() => useSelectBlockWithContext(), {
      wrapper: createWrapper(store),
    })

    // Act
    act(() => {
      result.current.selectBlock(
        1,
        { state: "nativeEditor" },
        { scrollIntoView: false },
      )
    })

    // Assert
    expect(result.current.drawer.currActiveIdx).toBe(1)
    expect(result.current.drawer.drawerState).toEqual({
      state: "nativeEditor",
    })
    expect(store.get(flashBlockIndexAtom)).toBe(1)
    expect(scrollIntoViewSpy).not.toHaveBeenCalled()
  })
})
