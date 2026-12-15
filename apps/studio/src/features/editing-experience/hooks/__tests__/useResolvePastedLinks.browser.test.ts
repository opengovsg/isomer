import { renderHook, waitFor } from "@testing-library/react"
import { Editor } from "@tiptap/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { MAX_BATCH_RESOURCE_IDS } from "~/schemas/resource"

import { useResolvePastedLinks } from "../useResolvePastedLinks"
import { BASE_EXTENSIONS, PROSE_EXTENSIONS } from "../useTextEditor/constants"

const fetchIds = vi.hoisted(() => vi.fn())
const fetchConfig = vi.hoisted(() => vi.fn())
// tRPC's useUtils is memoised, so the mock returns the same object each render.
const utils = vi.hoisted(() => ({
  site: { getConfig: { fetch: fetchConfig } },
  resource: { getIdsByPermalinks: { fetch: fetchIds } },
}))

vi.mock("next/router", () => ({
  useRouter: () => ({ query: { siteId: "1", pageId: "5" } }),
}))

vi.mock("~/utils/trpc", () => ({
  trpc: {
    useUtils: () => utils,
  },
}))

const createEditor = () => {
  const element = document.createElement("div")
  document.body.append(element)
  return new Editor({
    element,
    extensions: [...BASE_EXTENSIONS, ...PROSE_EXTENSIONS],
    content: { type: "prose", content: [{ type: "paragraph" }] },
  })
}

const paste = (editor: Editor, html: string) => {
  const clipboardData = new DataTransfer()
  clipboardData.setData("text/html", html)
  editor.view.dom.dispatchEvent(
    new ClipboardEvent("paste", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    }),
  )
}

const linkHrefs = (editor: Editor) => {
  const hrefs: unknown[] = []
  editor.state.doc.descendants((node) => {
    for (const mark of node.marks) {
      if (mark.type.name === "link") hrefs.push(mark.attrs.href)
    }
  })
  return hrefs
}

// The swap runs in the lookup's `.then`, a microtask after `fetch` resolves.
// A macrotask lets every pending microtask run, so assertions after this see
// the swap if one was going to happen.
const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0))

describe("useResolvePastedLinks", () => {
  let editor: Editor
  let unmount: () => void

  beforeEach(() => {
    fetchConfig.mockResolvedValue({ url: "https://www.agency.gov.sg" })
    editor = createEditor()
    ;({ unmount } = renderHook(() => useResolvePastedLinks(editor)))
    editor.commands.focus()
  })

  afterEach(() => {
    editor.destroy()
    fetchIds.mockReset()
    fetchConfig.mockReset()
    document.body.replaceChildren()
  })

  it("turns a link copied from the Studio preview into a page link", async () => {
    // Arrange
    fetchIds.mockResolvedValue({ "/about-us": 2 })

    // Act
    paste(
      editor,
      `<p>See <a href="${window.location.origin}/about-us">about us</a>.</p>`,
    )

    // Assert
    await waitFor(() => expect(linkHrefs(editor)).toEqual(["[resource:1:2]"]))
    expect(fetchIds).toHaveBeenCalledWith({
      siteId: 1,
      permalinks: ["/about-us"],
    })
  })

  it("turns a live-site link pasted from Word into a page link", async () => {
    // Arrange
    fetchIds.mockResolvedValue({ "/services/": 7 })

    // Act
    paste(
      editor,
      "<p class=MsoNormal>Read <a href=\"https://www.agency.gov.sg/services/\"><span style='color:#0563C1'>our services</span></a>.<o:p></o:p></p>",
    )

    // Assert
    await waitFor(() => expect(linkHrefs(editor)).toEqual(["[resource:1:7]"]))
  })

  it("leaves a link external when no page matches its path", async () => {
    // Arrange
    fetchIds.mockResolvedValue({ "/about-us": 2, "/gone": null })

    // Act
    paste(
      editor,
      '<p><a href="https://www.agency.gov.sg/about-us">about</a> <a href="https://www.agency.gov.sg/gone">gone</a></p>',
    )

    // Assert: wait for the known link to swap, so the swap has run before
    // checking the unknown one.
    await waitFor(() =>
      expect(linkHrefs(editor)).toEqual([
        "[resource:1:2]",
        "https://www.agency.gov.sg/gone",
      ]),
    )
    await flushPromises()
    expect(linkHrefs(editor)).toEqual([
      "[resource:1:2]",
      "https://www.agency.gov.sg/gone",
    ])
  })

  it("leaves a link external when the lookup fails", async () => {
    // Arrange
    fetchIds.mockRejectedValue(new Error("network"))

    // Act
    paste(editor, '<p><a href="https://www.agency.gov.sg/about-us">x</a></p>')

    // Assert: let the rejected lookup settle before checking.
    await waitFor(() => expect(fetchIds).toHaveBeenCalled())
    await flushPromises()
    expect(linkHrefs(editor)).toEqual(["https://www.agency.gov.sg/about-us"])
  })

  it("looks up every link in a long paste, in chunks", async () => {
    // Arrange: one more link than fits in a single request
    const count = MAX_BATCH_RESOURCE_IDS + 1
    const paths = Array.from({ length: count }, (_, i) => `/page-${i}`)
    fetchIds.mockImplementation(({ permalinks }: { permalinks: string[] }) =>
      Promise.resolve(
        Object.fromEntries(
          permalinks.map((path) => [path, Number(path.slice(6)) + 100]),
        ),
      ),
    )

    // Act
    paste(
      editor,
      `<p>${paths
        .map((path) => `<a href="https://www.agency.gov.sg${path}">x</a> `)
        .join("")}</p>`,
    )

    // Assert
    await waitFor(() =>
      expect(linkHrefs(editor)).toEqual(
        paths.map((_, i) => `[resource:1:${i + 100}]`),
      ),
    )
    expect(fetchIds).toHaveBeenCalledTimes(2)
    expect(fetchIds).toHaveBeenNthCalledWith(1, {
      siteId: 1,
      permalinks: paths.slice(0, MAX_BATCH_RESOURCE_IDS),
    })
    expect(fetchIds).toHaveBeenNthCalledWith(2, {
      siteId: 1,
      permalinks: paths.slice(MAX_BATCH_RESOURCE_IDS),
    })
  })

  it("leaves a matching link that was already in the document", async () => {
    // Arrange: an existing external link to the same URL
    fetchIds.mockResolvedValue({ "/about-us": 2 })
    editor.commands.setContent(
      '<p><a href="https://www.agency.gov.sg/about-us">existing</a></p><p></p>',
    )
    editor.commands.focus("end")

    // Act
    paste(editor, '<p><a href="https://www.agency.gov.sg/about-us">x</a></p>')

    // Assert
    await waitFor(() =>
      expect(linkHrefs(editor)).toEqual([
        "https://www.agency.gov.sg/about-us",
        "[resource:1:2]",
      ]),
    )
  })

  it("swaps the pasted link after text is typed before it", async () => {
    // Arrange
    let resolveIds: (ids: Record<string, number>) => void = () => undefined
    fetchIds.mockReturnValue(
      new Promise((resolve) => {
        resolveIds = resolve
      }),
    )
    paste(editor, '<p><a href="https://www.agency.gov.sg/about-us">x</a></p>')
    await waitFor(() => expect(fetchIds).toHaveBeenCalled())

    // Act: shift the pasted content, then answer the lookup
    editor.commands.insertContentAt(0, "<p>Typed first.</p>")
    resolveIds({ "/about-us": 2 })

    // Assert
    await waitFor(() => expect(linkHrefs(editor)).toEqual(["[resource:1:2]"]))
    expect(editor.getText()).toContain("Typed first.")
  })

  it("swaps nothing when the paste is undone before the lookup returns", async () => {
    // Arrange
    let resolveIds: (ids: Record<string, number>) => void = () => undefined
    fetchIds.mockReturnValue(
      new Promise((resolve) => {
        resolveIds = resolve
      }),
    )
    paste(editor, '<p><a href="https://www.agency.gov.sg/about-us">x</a></p>')
    await waitFor(() => expect(fetchIds).toHaveBeenCalled())

    // Act
    editor.commands.undo()
    resolveIds({ "/about-us": 2 })
    await flushPromises()

    // Assert
    expect(linkHrefs(editor)).toEqual([])
  })

  it("does not look up links to other sites", async () => {
    // Act
    paste(editor, '<p><a href="https://www.example.com/about-us">x</a></p>')
    await flushPromises()

    // Assert
    expect(fetchIds).not.toHaveBeenCalled()
    expect(linkHrefs(editor)).toEqual(["https://www.example.com/about-us"])
  })

  it("removes the whole paste with one undo after the link is swapped", async () => {
    // Arrange
    fetchIds.mockResolvedValue({ "/about-us": 2 })
    paste(editor, '<p><a href="https://www.agency.gov.sg/about-us">x</a></p>')
    await waitFor(() => expect(linkHrefs(editor)).toEqual(["[resource:1:2]"]))

    // Act
    editor.commands.undo()

    // Assert
    expect(linkHrefs(editor)).toEqual([])
    expect(editor.getText()).toBe("")
  })

  it("converts a live-site link pasted before the site config loads", async () => {
    // Arrange
    let resolveConfig: (config: { url: string }) => void = () => undefined
    fetchConfig.mockReturnValue(
      new Promise((resolve) => {
        resolveConfig = resolve
      }),
    )
    fetchIds.mockResolvedValue({ "/about-us": 2 })
    paste(editor, '<p><a href="https://www.agency.gov.sg/about-us">x</a></p>')

    // Act
    resolveConfig({ url: "https://www.agency.gov.sg" })

    // Assert
    await waitFor(() => expect(linkHrefs(editor)).toEqual(["[resource:1:2]"]))
  })

  it("still converts Studio links when the site config fails to load", async () => {
    // Arrange
    fetchConfig.mockRejectedValue(new Error("network"))
    fetchIds.mockResolvedValue({ "/about-us": 2 })

    // Act
    paste(editor, `<p><a href="${window.location.origin}/about-us">x</a></p>`)

    // Assert
    await waitFor(() => expect(linkHrefs(editor)).toEqual(["[resource:1:2]"]))
  })

  it("swaps nothing when the hook is unmounted before the lookup returns", async () => {
    // Arrange
    let resolveIds: (ids: Record<string, number>) => void = () => undefined
    fetchIds.mockReturnValue(
      new Promise((resolve) => {
        resolveIds = resolve
      }),
    )
    paste(editor, '<p><a href="https://www.agency.gov.sg/about-us">x</a></p>')
    await waitFor(() => expect(fetchIds).toHaveBeenCalled())

    // Act
    unmount()
    resolveIds({ "/about-us": 2 })
    await flushPromises()

    // Assert
    expect(linkHrefs(editor)).toEqual(["https://www.agency.gov.sg/about-us"])
  })
})
