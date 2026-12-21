// @vitest-environment jsdom

import type {
  IsomerComponent,
  IsomerSchema,
} from "@opengovsg/isomer-components"
import type { ModifiedAsset } from "~/types/assets"
import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useUploadBlockAssets } from "../useUploadBlockAssets"

const PAGE_WITH_BLOCK: IsomerSchema = {
  version: "0.1.0",
  layout: "homepage",
  page: {},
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

const toastMock = vi.hoisted(() => vi.fn())
const uploadAssetMock = vi.hoisted(() => vi.fn())
const uploadModifiedAssetsMock = vi.hoisted(() => vi.fn())
const setPreviewPageStateMock = vi.hoisted(() => vi.fn())
const setModifiedAssetsMock = vi.hoisted(() => vi.fn())

let drawerContextState = {
  pageId: 1,
  siteId: 2,
  currActiveIdx: 0,
  previewPageState: PAGE_WITH_BLOCK,
  modifiedAssets: [] as ModifiedAsset[],
}

vi.mock("@opengovsg/design-system-react", async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...(actual as Record<string, unknown>),
    useToast: () => toastMock,
  }
})

vi.mock("~/contexts/useEditorDrawerContext", () => ({
  useEditorDrawerContext: () => ({
    ...drawerContextState,
    setPreviewPageState: setPreviewPageStateMock,
    setModifiedAssets: setModifiedAssetsMock,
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

beforeEach(() => {
  drawerContextState = {
    pageId: 1,
    siteId: 2,
    currActiveIdx: 0,
    previewPageState: PAGE_WITH_BLOCK,
    modifiedAssets: [],
  }
  toastMock.mockClear()
  uploadAssetMock.mockReset()
  uploadModifiedAssetsMock.mockReset()
  setPreviewPageStateMock.mockClear()
  setModifiedAssetsMock.mockClear()
})

describe("useUploadBlockAssets", () => {
  it("returns previewPageState directly when there are no modified assets", async () => {
    // Arrange
    const { result } = renderHook(() => useUploadBlockAssets())

    // Act
    let nextPageState: IsomerSchema | undefined
    await act(async () => {
      nextPageState = await result.current.uploadBlockAssets()
    })

    // Assert
    expect(nextPageState).toBe(PAGE_WITH_BLOCK)
    expect(uploadModifiedAssetsMock).not.toHaveBeenCalled()
  })

  it("returns undefined when currActiveIdx points to no block", async () => {
    // Arrange
    drawerContextState = {
      ...drawerContextState,
      currActiveIdx: 99,
      modifiedAssets: [{ path: "image.src", file: new File([], "a.png") }],
    }
    const { result } = renderHook(() => useUploadBlockAssets())

    // Act
    let nextPageState: IsomerSchema | undefined = PAGE_WITH_BLOCK
    await act(async () => {
      nextPageState = await result.current.uploadBlockAssets()
    })

    // Assert
    expect(nextPageState).toBeUndefined()
    expect(uploadModifiedAssetsMock).not.toHaveBeenCalled()
  })

  it("aborts, retains failed uploads, and preserves succeeded uploads in previewPageState on partial failure", async () => {
    // Arrange
    const succeededAsset: ModifiedAsset = {
      path: "succeeded.src",
      file: new File([], "ok.png"),
    }
    const failedAsset: ModifiedAsset = {
      path: "failed.src",
      file: new File([], "bad.png"),
    }
    drawerContextState = {
      ...drawerContextState,
      modifiedAssets: [succeededAsset, failedAsset],
    }
    uploadModifiedAssetsMock.mockImplementation(
      ({
        block,
        onError,
      }: {
        block: Record<string, unknown>
        onError: (failed: ModifiedAsset[]) => void
      }) => {
        // Simulate uploadModifiedAssets mutating `block` for the upload that succeeded.
        block.uploadedUrl = "/images/ok.png"
        onError([failedAsset])
        return Promise.resolve(false)
      },
    )
    const { result } = renderHook(() => useUploadBlockAssets())

    // Act
    let nextPageState: IsomerSchema | undefined = PAGE_WITH_BLOCK
    await act(async () => {
      nextPageState = await result.current.uploadBlockAssets()
    })

    // Assert
    expect(nextPageState).toBeUndefined()
    expect(setModifiedAssetsMock).toHaveBeenCalledWith([failedAsset])
    expect(setPreviewPageStateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        content: [expect.objectContaining({ uploadedUrl: "/images/ok.png" })],
      }),
    )
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Error uploading files/images",
        description:
          "An error occurred while uploading 1/2 files/images. Please try again later.",
        status: "error",
      }),
    )
  })

  it("returns the updated page state when all asset uploads succeed", async () => {
    // Arrange
    drawerContextState = {
      ...drawerContextState,
      modifiedAssets: [{ path: "image.src", file: new File([], "a.png") }],
    }
    uploadModifiedAssetsMock.mockImplementation(
      ({
        block,
        onSuccess,
      }: {
        block: IsomerComponent
        onSuccess: (updated: IsomerComponent) => void
      }) => {
        onSuccess({ ...block, uploadedUrl: "/images/a.png" } as IsomerComponent)
        return Promise.resolve(true)
      },
    )
    const { result } = renderHook(() => useUploadBlockAssets())

    // Act
    let nextPageState: IsomerSchema | undefined
    await act(async () => {
      nextPageState = await result.current.uploadBlockAssets()
    })

    // Assert
    expect(nextPageState).toEqual(
      expect.objectContaining({
        content: [expect.objectContaining({ uploadedUrl: "/images/a.png" })],
      }),
    )
    expect(toastMock).not.toHaveBeenCalled()
  })
})
