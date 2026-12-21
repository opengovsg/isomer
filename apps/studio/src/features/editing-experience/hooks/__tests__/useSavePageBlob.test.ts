// @vitest-environment jsdom

import type { IsomerSchema } from "@opengovsg/isomer-components"
import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { CHANGES_SAVED_PLEASE_PUBLISH_MESSAGE } from "~/features/editing-experience/components/constants"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { useSavePageBlob } from "../useSavePageBlob"
import { useSavePageBlobWithAssetUpload } from "../useSavePageBlobWithAssetUpload"

const BASE_PAGE: IsomerSchema = {
  version: "0.1.0",
  layout: "homepage",
  page: {},
  content: [],
}

const mutateAsyncMock = vi.hoisted(() => vi.fn())
const invalidateReadPageAndBlobMock = vi.hoisted(() =>
  vi.fn(() => Promise.resolve(undefined)),
)
const invalidateReadPageMock = vi.hoisted(() =>
  vi.fn(() => Promise.resolve(undefined)),
)
const invalidateCountFilterUsageMock = vi.hoisted(() => vi.fn())
const toastMock = vi.hoisted(() => vi.fn())
const captureSiteEventMock = vi.hoisted(() => vi.fn())
const setSavedPageStateMock = vi.hoisted(() => vi.fn())
const setPreviewPageStateMock = vi.hoisted(() => vi.fn())
const uploadAssetMock = vi.hoisted(() => vi.fn())
const uploadModifiedAssetsMock = vi.hoisted(() => vi.fn())

let editorDrawerType: ResourceType = ResourceType.Page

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
    type: editorDrawerType,
    setSavedPageState: setSavedPageStateMock,
    setPreviewPageState: setPreviewPageStateMock,
  }),
}))

vi.mock("~/hooks/useUploadAssetMutation", () => ({
  useUploadAssetMutation: () => ({
    mutateAsync: uploadAssetMock,
    isPending: false,
  }),
}))

vi.mock("~/features/editing-experience/components/utils", () => ({
  uploadModifiedAssets: uploadModifiedAssetsMock,
}))

const renderSaveHook = (
  options: Parameters<typeof useSavePageBlob>[0] = { pageId: 1, siteId: 2 },
) => renderHook(() => useSavePageBlob(options))

const renderSaveWithAssetHook = (
  options: Parameters<typeof useSavePageBlobWithAssetUpload>[0] = {
    pageId: 1,
    siteId: 2,
  },
) => renderHook(() => useSavePageBlobWithAssetUpload(options))

const PAGE_WITH_BLOCK: IsomerSchema = {
  ...BASE_PAGE,
  content: [
    {
      type: "prose",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "hello" }],
        },
      ],
    },
  ],
}

beforeEach(() => {
  editorDrawerType = ResourceType.Page
  mutateAsyncMock.mockReset()
  mutateAsyncMock.mockResolvedValue(undefined)
  invalidateReadPageAndBlobMock.mockClear()
  invalidateReadPageMock.mockClear()
  invalidateCountFilterUsageMock.mockClear()
  toastMock.mockClear()
  captureSiteEventMock.mockClear()
  setSavedPageStateMock.mockClear()
  setPreviewPageStateMock.mockClear()
  uploadModifiedAssetsMock.mockReset()
})

describe("useSavePageBlob", () => {
  it("commits saved page state, telemetry, cache invalidation, and custom success toast on success", async () => {
    // Arrange
    const { result } = renderSaveHook({
      pageId: 10,
      siteId: 20,
      successToastTitle: "Custom saved message",
    })

    // Act
    let didSave = false
    await act(async () => {
      didSave = await result.current.savePageBlob({
        pageState: BASE_PAGE,
        onAfterCommit: () => {},
      })
    })

    // Assert
    expect(didSave).toBe(true)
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
    expect(setSavedPageStateMock).toHaveBeenCalledWith(BASE_PAGE)
    expect(setPreviewPageStateMock).toHaveBeenCalledWith(BASE_PAGE)
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "success",
        title: "Custom saved message",
      }),
    )
  })

  it("invalidates countFilterUsage for collection pages", async () => {
    // Arrange
    editorDrawerType = ResourceType.CollectionPage
    const { result } = renderSaveHook({ pageId: 1, siteId: 1 })

    // Act
    await act(async () => {
      await result.current.savePageBlob({ pageState: BASE_PAGE })
    })

    // Assert
    expect(invalidateCountFilterUsageMock).toHaveBeenCalled()
  })

  it("shows default error toast and skips commit and success cleanup on failure", async () => {
    // Arrange
    mutateAsyncMock.mockRejectedValueOnce(new Error("network down"))
    const afterCommit = vi.fn()
    const { result } = renderSaveHook({ pageId: 1, siteId: 1 })

    // Act
    let didSave = true
    await act(async () => {
      didSave = await result.current.savePageBlob({
        pageState: BASE_PAGE,
        onAfterCommit: afterCommit,
      })
    })

    // Assert
    expect(didSave).toBe(false)
    expect(setSavedPageStateMock).not.toHaveBeenCalled()
    expect(setPreviewPageStateMock).not.toHaveBeenCalled()
    expect(afterCommit).not.toHaveBeenCalled()
    expect(captureSiteEventMock).not.toHaveBeenCalled()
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
    const { result } = renderSaveHook({
      pageId: 1,
      siteId: 1,
      errorToastTitle: "Failed to convert page",
    })

    // Act
    await act(async () => {
      await result.current.savePageBlob({ pageState: BASE_PAGE })
    })

    // Assert
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Failed to convert page",
      }),
    )
  })

  it("runs onBeforeCommit before committing saved page state", async () => {
    // Arrange
    const callOrder: string[] = []
    const onBeforeCommit = () => {
      callOrder.push("onBeforeCommit")
    }
    setSavedPageStateMock.mockImplementation(() => {
      callOrder.push("setSavedPageState")
    })
    const { result } = renderSaveHook({ pageId: 1, siteId: 1 })

    // Act
    await act(async () => {
      await result.current.savePageBlob({
        pageState: BASE_PAGE,
        onBeforeCommit,
      })
    })

    // Assert
    expect(callOrder).toEqual(["onBeforeCommit", "setSavedPageState"])
  })

  it("aborts save on partial asset upload failure and retains failed uploads", async () => {
    // Arrange
    const failedAsset = { path: "image.src", file: new File([], "a.png") }
    const setModifiedAssets = vi.fn()
    const setPreviewPageState = vi.fn()
    uploadModifiedAssetsMock.mockImplementation(
      ({ onError }: { onError: (failed: unknown[]) => void }) => {
        onError([failedAsset])
        return Promise.resolve(false)
      },
    )
    const { result } = renderSaveWithAssetHook({ pageId: 1, siteId: 1 })

    // Act
    let didSave = true
    await act(async () => {
      didSave = await result.current.savePageBlobWithAssetUpload({
        previewPageState: PAGE_WITH_BLOCK,
        setPreviewPageState,
        modifiedAssets: [failedAsset],
        setModifiedAssets,
        uploadBlockIdx: 0,
      })
    })

    // Assert
    expect(didSave).toBe(false)
    expect(mutateAsyncMock).not.toHaveBeenCalled()
    expect(setModifiedAssets).toHaveBeenCalledWith([failedAsset])
    expect(setPreviewPageState).toHaveBeenCalled()
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Error uploading files/images",
        status: "error",
      }),
    )
  })

  it("clears modified assets after upload and save succeed", async () => {
    // Arrange
    const setModifiedAssets = vi.fn()
    const setPreviewPageState = vi.fn()
    uploadModifiedAssetsMock.mockResolvedValue(true)
    const { result } = renderSaveWithAssetHook({ pageId: 1, siteId: 1 })

    // Act
    await act(async () => {
      await result.current.savePageBlobWithAssetUpload({
        previewPageState: PAGE_WITH_BLOCK,
        setPreviewPageState,
        modifiedAssets: [{ path: "x", file: new File([], "b.png") }],
        setModifiedAssets,
        uploadBlockIdx: 0,
      })
    })

    // Assert
    expect(mutateAsyncMock).toHaveBeenCalled()
    expect(setModifiedAssets).toHaveBeenCalledWith([])
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "success",
        title: CHANGES_SAVED_PLEASE_PUBLISH_MESSAGE,
      }),
    )
  })
})
