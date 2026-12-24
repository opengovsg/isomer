import { act, renderHook, waitFor } from "@testing-library/react"
import { IMAGE_PLACEHOLDER_PREFIX } from "~/schemas/ai"

import { useDocumentPage } from "../useDocumentPage"

const { generate, createPage, getPresignedPutUrl } = vi.hoisted(() => ({
  generate: vi.fn(),
  createPage: vi.fn(),
  getPresignedPutUrl: vi.fn(),
}))
vi.mock("~/utils/trpc", () => ({
  trpc: {
    useUtils: () => ({
      client: {
        ai: { generatePageFromDocument: { mutate: generate } },
        page: { createPage: { mutate: createPage } },
        asset: { getPresignedPutUrl: { mutate: getPresignedPutUrl } },
      },
    }),
  },
}))

const VALUES = {
  title: "My page",
  permalink: "my-page",
  layout: "content",
} as const
const getDocument = (images = new Map<string, File>()) => ({
  fileType: "docx" as const,
  wordCount: 0,
  units: [],
  images,
  notices: [],
})

describe("useDocumentPage", () => {
  beforeEach(() => vi.resetAllMocks())

  it("saves during the animation, and says it's ready after it", async () => {
    // Arrange
    generate.mockResolvedValue({ content: { content: [] }, reviewItems: [] })
    createPage.mockResolvedValue({ pageId: "1" })
    const onSaved = vi.fn()
    const { result } = renderHook(() => useDocumentPage({ siteId: 1, onSaved }))
    const onCreated = vi.fn()

    // Act
    act(() => {
      void result.current
        .createFromDocument(getDocument(), VALUES)
        .then(onCreated)
    })

    // Assert
    await waitFor(() => expect(createPage).toHaveBeenCalledOnce())
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith("1"))
    expect(result.current.build?.stage).toBe("saving")
    expect(onCreated).not.toHaveBeenCalled()
    act(() => result.current.onRevealed())
    await waitFor(() => expect(result.current.build?.stage).toBe("ready"))
    expect(result.current.build).toMatchObject({ pageId: "1" })
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith({ pageId: "1" }))
  })

  it("cancels straight away while images upload, without saving", async () => {
    // Arrange
    generate.mockResolvedValue({
      content: {
        content: [
          { type: "image", src: `${IMAGE_PLACEHOLDER_PREFIX}img1`, alt: "" },
        ],
      },
      reviewItems: [],
    })
    getPresignedPutUrl.mockImplementation(
      (_input: unknown, { signal }: { signal: AbortSignal }) =>
        new Promise((_, reject) => {
          signal.addEventListener("abort", () => reject(new Error("Aborted")))
        }),
    )
    const { result } = renderHook(() => useDocumentPage({ siteId: 1 }))
    const images = new Map([["img1", new File(["x"], "img1.jpg")]])
    act(() => {
      void result.current.createFromDocument(getDocument(images), VALUES)
    })
    await waitFor(() => expect(getPresignedPutUrl).toHaveBeenCalledOnce())

    // Act
    act(() => result.current.cancelBuild())

    // Assert
    await waitFor(() => expect(result.current.build).toBeUndefined())
    expect(createPage).not.toHaveBeenCalled()
  })

  it("finishes saving the page even if the build is cancelled meanwhile", async () => {
    // Arrange
    generate.mockResolvedValue({ content: { content: [] }, reviewItems: [] })
    let finishSaving = () => {}
    createPage.mockImplementation(
      (_input: unknown, options?: { signal?: AbortSignal }) =>
        new Promise((resolve, reject) => {
          finishSaving = () => resolve({ pageId: "1" })
          options?.signal?.addEventListener("abort", () =>
            reject(new Error("The save was aborted")),
          )
        }),
    )
    const { result } = renderHook(() => useDocumentPage({ siteId: 1 }))
    let created: ReturnType<typeof result.current.createFromDocument>
    act(() => {
      created = result.current.createFromDocument(getDocument(), VALUES)
    })
    await waitFor(() => expect(createPage).toHaveBeenCalledOnce())

    // Act
    act(() => result.current.cancelBuild())
    finishSaving()

    // Assert
    await act(async () => {
      await expect(created).resolves.toEqual({ pageId: "1" })
    })
    expect(result.current.build?.stage).toBe("ready")
  })
})
