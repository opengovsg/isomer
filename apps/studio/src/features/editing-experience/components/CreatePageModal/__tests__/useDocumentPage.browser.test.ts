import { act, renderHook, waitFor } from "@testing-library/react"

import { useDocumentPage } from "../useDocumentPage"

const { generate, createPage } = vi.hoisted(() => ({
  generate: vi.fn(),
  createPage: vi.fn(),
}))
vi.mock("~/utils/trpc", () => ({
  trpc: {
    useUtils: () => ({
      client: {
        ai: { generatePageFromDocument: { mutate: generate } },
        page: { createPage: { mutate: createPage } },
      },
    }),
  },
}))

describe("useDocumentPage", () => {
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
      created = result.current.createFromDocument(
        {
          fileType: "docx",
          wordCount: 0,
          units: [],
          images: new Map(),
          notices: [],
        },
        { title: "My page", permalink: "my-page", layout: "content" },
      )
    })
    await waitFor(() => expect(result.current.build?.stage).toBe("assembling"))
    act(() => result.current.onRevealed())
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
