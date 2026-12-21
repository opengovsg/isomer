// @vitest-environment jsdom

import type { IsomerSchema } from "@opengovsg/isomer-components"
import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { CHANGES_SAVED_PLEASE_PUBLISH_MESSAGE } from "~/features/editing-experience/components/constants"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { useSavePageBlob } from "../useSavePageBlob"

const BASE_PAGE: IsomerSchema = {
  version: "0.1.0",
  layout: "homepage",
  page: {},
  content: [],
}

const UPDATED_PAGE: IsomerSchema = {
  ...BASE_PAGE,
  content: [
    {
      type: "prose",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "updated" }],
        },
      ],
    },
  ],
}

const mutateAsyncMock = vi.hoisted(() => vi.fn())
const invalidateReadPageAndBlobMock = vi.hoisted(() =>
  vi.fn(() => Promise.resolve(undefined)),
)
const invalidateReadPageMock = vi.hoisted(() =>
  vi.fn(() => Promise.resolve(undefined)),
)
const invalidateCountFilterUsageMock = vi.hoisted(() =>
  vi.fn(() => Promise.resolve(undefined)),
)
const toastMock = vi.hoisted(() => vi.fn())
const captureSiteEventMock = vi.hoisted(() => vi.fn())
const setDrawerStateMock = vi.hoisted(() => vi.fn())
const setSavedPageStateMock = vi.hoisted(() => vi.fn())
const setPreviewPageStateMock = vi.hoisted(() => vi.fn())

let drawerContextState = {
  pageId: 1,
  siteId: 2,
  type: ResourceType.Page as ResourceType,
  previewPageState: BASE_PAGE,
}

vi.mock("~/utils/trpc", () => ({
  trpc: {
    page: {
      updatePageBlob: {
        useMutation: () => ({
          mutateAsync: mutateAsyncMock,
          isPending: false,
        }),
      },
    },
    useUtils: () => ({
      page: {
        readPageAndBlob: { invalidate: invalidateReadPageAndBlobMock },
        readPage: { invalidate: invalidateReadPageMock },
      },
      collection: {
        countFilterUsage: { invalidate: invalidateCountFilterUsageMock },
      },
    }),
  },
}))

vi.mock("@opengovsg/design-system-react", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...(actual as Record<string, unknown>),
    useToast: () => toastMock,
  }
})

vi.mock("~/lib/posthogCapture", () => ({
  captureSiteEvent: captureSiteEventMock,
}))

vi.mock("~/contexts/useEditorDrawerContext", () => ({
  useEditorDrawerContext: () => ({
    ...drawerContextState,
    setDrawerState: setDrawerStateMock,
    setSavedPageState: setSavedPageStateMock,
    setPreviewPageState: setPreviewPageStateMock,
  }),
}))

beforeEach(() => {
  drawerContextState = {
    pageId: 1,
    siteId: 2,
    type: ResourceType.Page,
    previewPageState: BASE_PAGE,
  }
  mutateAsyncMock.mockReset()
  mutateAsyncMock.mockResolvedValue(undefined)
  invalidateReadPageAndBlobMock.mockClear()
  invalidateReadPageMock.mockClear()
  invalidateCountFilterUsageMock.mockClear()
  toastMock.mockClear()
  captureSiteEventMock.mockClear()
  setDrawerStateMock.mockClear()
  setSavedPageStateMock.mockClear()
  setPreviewPageStateMock.mockClear()
})

describe("useSavePageBlob", () => {
  it("commits saved state, resets drawer, fires telemetry, invalidates caches, and shows custom toast on success", async () => {
    // Arrange
    drawerContextState = {
      ...drawerContextState,
      pageId: 10,
      siteId: 20,
    }
    const { result } = renderHook(() =>
      useSavePageBlob({ successToastTitle: "Custom saved message" }),
    )

    // Act
    let didSave = false
    await act(async () => {
      didSave = await result.current.savePageBlob(BASE_PAGE)
    })

    // Assert
    expect(didSave).toBe(true)
    expect(mutateAsyncMock).toHaveBeenCalledWith({
      pageId: 10,
      siteId: 20,
      content: JSON.stringify(BASE_PAGE),
    })
    expect(captureSiteEventMock).toHaveBeenCalledWith("page_changes_saved", 20)
    expect(invalidateReadPageAndBlobMock).toHaveBeenCalledWith({
      pageId: 10,
      siteId: 20,
    })
    expect(invalidateReadPageMock).toHaveBeenCalledWith({
      pageId: 10,
      siteId: 20,
    })
    expect(invalidateCountFilterUsageMock).not.toHaveBeenCalled()
    expect(setDrawerStateMock).toHaveBeenCalledWith({ state: "root" })
    expect(setSavedPageStateMock).toHaveBeenCalledWith(BASE_PAGE)
    expect(setPreviewPageStateMock).not.toHaveBeenCalled()
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "success",
        title: "Custom saved message",
      }),
    )
  })

  it("uses the default success toast and invalidates countFilterUsage for collection pages", async () => {
    // Arrange
    drawerContextState.type = ResourceType.CollectionPage
    const { result } = renderHook(() => useSavePageBlob())

    // Act
    await act(async () => {
      await result.current.savePageBlob(BASE_PAGE)
    })

    // Assert
    expect(invalidateCountFilterUsageMock).toHaveBeenCalled()
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "success",
        title: CHANGES_SAVED_PLEASE_PUBLISH_MESSAGE,
      }),
    )
  })

  it("resets the drawer before committing saved and preview state when pageState differs from preview", async () => {
    // Arrange
    const callOrder: string[] = []
    setDrawerStateMock.mockImplementation(() => {
      callOrder.push("setDrawerState")
    })
    setSavedPageStateMock.mockImplementation(() => {
      callOrder.push("setSavedPageState")
    })
    setPreviewPageStateMock.mockImplementation(() => {
      callOrder.push("setPreviewPageState")
    })
    const { result } = renderHook(() => useSavePageBlob())

    // Act
    await act(async () => {
      await result.current.savePageBlob(UPDATED_PAGE)
    })

    // Assert
    expect(callOrder).toEqual([
      "setDrawerState",
      "setSavedPageState",
      "setPreviewPageState",
    ])
    expect(setPreviewPageStateMock).toHaveBeenCalledWith(UPDATED_PAGE)
  })

  it("shows default error toast and skips drawer reset, state commit, telemetry, and invalidation on failure", async () => {
    // Arrange
    mutateAsyncMock.mockRejectedValueOnce(new Error("network down"))
    const { result } = renderHook(() => useSavePageBlob())

    // Act
    let didSave = true
    await act(async () => {
      didSave = await result.current.savePageBlob(UPDATED_PAGE)
    })

    // Assert
    expect(didSave).toBe(false)
    expect(setDrawerStateMock).not.toHaveBeenCalled()
    expect(setSavedPageStateMock).not.toHaveBeenCalled()
    expect(setPreviewPageStateMock).not.toHaveBeenCalled()
    expect(captureSiteEventMock).not.toHaveBeenCalled()
    expect(invalidateReadPageAndBlobMock).not.toHaveBeenCalled()
    expect(invalidateReadPageMock).not.toHaveBeenCalled()
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "error",
        title: "Failed to save changes",
        description: "network down",
      }),
    )
  })

  it("uses a custom error toast title on failure", async () => {
    // Arrange
    mutateAsyncMock.mockRejectedValueOnce(new Error("boom"))
    const { result } = renderHook(() =>
      useSavePageBlob({ errorToastTitle: "Failed to convert page" }),
    )

    // Act
    await act(async () => {
      await result.current.savePageBlob(BASE_PAGE)
    })

    // Assert
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "error",
        title: "Failed to convert page",
        description: "boom",
      }),
    )
  })
})
