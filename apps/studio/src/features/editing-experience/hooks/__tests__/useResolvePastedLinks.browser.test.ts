import { renderHook, waitFor } from "@testing-library/react"
import { Editor } from "@tiptap/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useResolvePastedLinks } from "../useResolvePastedLinks"
import { BASE_EXTENSIONS, PROSE_EXTENSIONS } from "../useTextEditor/constants"

const fetchIds = vi.hoisted(() => vi.fn())

vi.mock("next/router", () => ({
  useRouter: () => ({ query: { siteId: "1", pageId: "5" } }),
}))

vi.mock("~/utils/trpc", () => ({
  trpc: {
    site: {
      getConfig: {
        useQuery: () => ({ data: { url: "https://www.agency.gov.sg" } }),
      },
    },
    useUtils: () => ({
      resource: { getIdsByPermalinks: { fetch: fetchIds } },
    }),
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

describe("useResolvePastedLinks", () => {
  let editor: Editor

  beforeEach(() => {
    editor = createEditor()
    renderHook(() => useResolvePastedLinks(editor))
    editor.commands.focus()
  })

  afterEach(() => {
    editor.destroy()
    fetchIds.mockReset()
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
    fetchIds.mockResolvedValue({ "/services": 7 })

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
    fetchIds.mockResolvedValue({ "/gone": null })

    // Act
    paste(editor, '<p><a href="https://www.agency.gov.sg/gone">gone</a></p>')

    // Assert
    await waitFor(() => expect(fetchIds).toHaveBeenCalled())
    expect(linkHrefs(editor)).toEqual(["https://www.agency.gov.sg/gone"])
  })

  it("leaves a link external when the lookup fails", async () => {
    // Arrange
    fetchIds.mockRejectedValue(new Error("network"))

    // Act
    paste(editor, '<p><a href="https://www.agency.gov.sg/about-us">x</a></p>')

    // Assert
    await waitFor(() => expect(fetchIds).toHaveBeenCalled())
    expect(linkHrefs(editor)).toEqual(["https://www.agency.gov.sg/about-us"])
  })

  it("does not look up links to other sites", () => {
    // Act
    paste(editor, '<p><a href="https://www.example.com/about-us">x</a></p>')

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
})
