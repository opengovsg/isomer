import type { JSONContent } from "@tiptap/react"
import type { Editor as TiptapEditor } from "@tiptap/react"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import { useState } from "react"
import { describe, expect, it } from "vitest"
import { userEvent } from "vitest/browser"
import { Editor } from "~/features/editing-experience/components/form-builder/renderers/TipTapEditor/components"
import { useTextEditor } from "~/features/editing-experience/hooks/useTextEditor"
import { EXPANDED_TABLE_ATTR } from "~/features/editing-experience/utils/expandTableEditor"
import { theme } from "~/theme"

import { revealEmptyTableCaptions } from "./captionValidation"
import { TABLE_CAPTION_ERROR, TABLE_CAPTION_PLACEHOLDER } from "./TableCaption"
import {
  LEGACY_REQUIRED_TABLE_CAPTION,
  LEGACY_DEFAULT_TABLE_CAPTION,
} from "./utils"

const tableContent = (caption: string, columnWidths?: number[]) => ({
  type: "table",
  attrs: { caption, ...(columnWidths ? { columnWidths } : {}) },
  content: [
    {
      type: "tableRow",
      content: ["Column A", "Column B"].map((text) => ({
        type: "tableHeader",
        content: [{ type: "paragraph", content: [{ type: "text", text }] }],
      })),
    },
    {
      type: "tableRow",
      content: ["Row 1, A", "Row 1, B"].map((text) => ({
        type: "tableCell",
        content: [{ type: "paragraph", content: [{ type: "text", text }] }],
      })),
    },
  ],
})

const Harness = ({
  initialContent,
  onEditorReady,
  pageAction,
}: {
  initialContent: JSONContent
  onEditorReady?: (editor: TiptapEditor) => void
  pageAction?: string
}) => {
  const [content, setContent] = useState<JSONContent | undefined>(
    initialContent,
  )
  const editor = useTextEditor({ data: content, handleChange: setContent })

  if (editor) onEditorReady?.(editor)

  if (!editor) return null

  return (
    <>
      {pageAction ? <button type="button">{pageAction}</button> : null}
      <Editor
        editor={editor}
        menubar={() => <button type="button">Page toolbar</button>}
      />
    </>
  )
}

const renderHarness = (
  initialContent: JSONContent,
  options?: { pageAction?: string },
) => {
  let editor: TiptapEditor | undefined
  const utils = render(
    <ThemeProvider theme={theme}>
      <Harness
        initialContent={initialContent}
        onEditorReady={(e) => {
          editor = e
        }}
        pageAction={options?.pageAction}
      />
    </ThemeProvider>,
  )
  return { ...utils, getEditor: () => editor }
}

const getColumnWidths = (editor: TiptapEditor): unknown => {
  let widths: unknown
  editor.state.doc.descendants((node) => {
    if (node.type.name === "table") {
      widths = node.attrs.columnWidths
      return false
    }
    return true
  })
  return widths
}

const getTableCaptions = (editor: TiptapEditor): string[] => {
  const captions: string[] = []
  editor.state.doc.descendants((node) => {
    if (node.type.name === "table") {
      captions.push((node.attrs.caption as string | undefined) ?? "")
      return false
    }
    return true
  })
  return captions
}

const tableRanges = (editor: TiptapEditor) => {
  const ranges: { from: number; to: number }[] = []
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name !== "table") return true
    ranges.push({ from: pos, to: pos + node.nodeSize })
    return false
  })
  return ranges
}

const nthCellPos = (editor: TiptapEditor, index: number): number => {
  let seen = 0
  let found: number | null = null
  editor.state.doc.descendants((node, pos) => {
    if (found !== null) return false
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      if (seen === index) {
        found = pos
        return false
      }
      seen += 1
    }
    return true
  })
  if (found === null) throw new Error(`Could not find cell at index ${index}`)
  return found
}

const selectCells = (
  editor: TiptapEditor,
  startIndex: number,
  endIndex: number,
) => {
  editor
    .chain()
    .focus()
    .setCellSelection({
      anchorCell: nthCellPos(editor, startIndex),
      headCell: nthCellPos(editor, endIndex),
    })
    .run()
}

const placeCaretOnText = (
  editor: TiptapEditor,
  text: string,
  within?: { from: number; to: number },
) => {
  let textPos: number | undefined
  const visit = (node: { isText: boolean; text?: string }, pos: number) => {
    if (textPos !== undefined) return false
    if (node.isText && node.text === text) {
      textPos = pos
      return false
    }
    return true
  }
  if (within) editor.state.doc.nodesBetween(within.from, within.to, visit)
  else editor.state.doc.descendants(visit)
  if (textPos === undefined) throw new Error(`expected text "${text}"`)
  editor.commands.setTextSelection(textPos)
}

const getCaptionTextarea = async () =>
  screen.findByRole("textbox", { name: "Table caption" })

const getTableAttrs = (editor: TiptapEditor): Record<string, unknown>[] => {
  const attrs: Record<string, unknown>[] = []
  editor.state.doc.descendants((node) => {
    if (node.type.name !== "table") return true
    attrs.push(node.attrs)
    return false
  })
  return attrs
}

describe("TableCaption", () => {
  it("renders an empty caption line with a placeholder and Show caption on", async () => {
    renderHarness({ type: "prose", content: [tableContent("")] })

    const textarea = await getCaptionTextarea()
    expect(textarea).toHaveValue("")
    expect(textarea).toHaveAttribute("placeholder", TABLE_CAPTION_PLACEHOLDER)
    expect(screen.getByRole("checkbox", { name: "Show caption" })).toBeChecked()
    expect(screen.queryByText(TABLE_CAPTION_ERROR)).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Reset column width" }),
    ).not.toBeInTheDocument()
  })

  it("shows a reset control only after column widths are edited", async () => {
    // Arrange
    renderHarness({
      type: "prose",
      content: [tableContent("Sized columns", [180, 240])],
    })
    const reset = await screen.findByRole("button", {
      name: "Reset column width",
    })

    // Act
    await userEvent.hover(reset)

    // Assert
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Reset column width",
    )
  })

  it("clears edited column widths from the reset control", async () => {
    // Arrange
    const { getEditor } = renderHarness({
      type: "prose",
      content: [tableContent("Sized columns", [180, 240])],
    })
    const reset = await screen.findByRole("button", {
      name: "Reset column width",
    })

    // Act
    await userEvent.click(reset)

    // Assert
    await waitFor(() => {
      expect(getColumnWidths(getEditor()!)).toBeNull()
    })
    expect(
      screen.queryByRole("button", { name: "Reset column width" }),
    ).not.toBeInTheDocument()
  })

  it("shows the placeholder for legacy and current default placeholder captions", async () => {
    renderHarness({
      type: "prose",
      content: [
        tableContent(LEGACY_DEFAULT_TABLE_CAPTION),
        {
          type: "paragraph",
          content: [{ type: "text", text: "between tables" }],
        },
        tableContent(LEGACY_REQUIRED_TABLE_CAPTION),
      ],
    })

    const textareas = await screen.findAllByRole("textbox", {
      name: "Table caption",
    })
    expect(textareas).toHaveLength(2)
    for (const textarea of textareas) {
      expect(textarea).toHaveValue("")
    }
  })

  it("writes the caption on every keystroke", async () => {
    const { getEditor } = renderHarness({
      type: "prose",
      content: [tableContent("")],
    })

    const textarea = await getCaptionTextarea()
    await userEvent.type(textarea, "Fees")

    expect(getTableCaptions(getEditor()!)).toEqual(["Fees"])
    expect(textarea).toHaveValue("Fees")
  })

  it("moves the caret into the first cell on Enter without adding a newline", async () => {
    const { getEditor } = renderHarness({
      type: "prose",
      content: [tableContent("Fees")],
    })

    const textarea = await getCaptionTextarea()
    await userEvent.click(textarea)
    await userEvent.keyboard("{Enter}")

    expect(getTableCaptions(getEditor()!)).toEqual(["Fees"])
    await waitFor(() => {
      expect(getEditor()!.isFocused).toBe(true)
    })
    expect(getEditor()!.state.selection.$from.parent.textContent).toBe(
      "Column A",
    )
  })

  it("accepts a long caption without a length limit", async () => {
    const longCaption = "Fees for the 2026 intake ".repeat(20).trim()
    const { getEditor } = renderHarness({
      type: "prose",
      content: [tableContent(longCaption)],
    })

    expect(await getCaptionTextarea()).toHaveValue(longCaption)
    expect(getTableCaptions(getEditor()!)).toEqual([longCaption])
  })

  it("gives newly inserted tables an empty, shown caption", async () => {
    const { getEditor } = renderHarness({ type: "prose", content: [] })

    await waitFor(() => {
      expect(getEditor()).toBeDefined()
    })
    getEditor()!
      .chain()
      .focus()
      .insertTable({ rows: 2, cols: 2, withHeaderRow: true })
      .run()

    expect(await getCaptionTextarea()).toHaveValue("")
    expect(getTableAttrs(getEditor()!)).toMatchObject([
      { caption: "", showCaption: true },
    ])
  })

  it("hides the caption from the site but keeps it in the editor when Show caption is off", async () => {
    const { getEditor } = renderHarness({
      type: "prose",
      content: [tableContent("Fees")],
    })

    await userEvent.click(await screen.findByText("Show caption"))

    await waitFor(() => {
      expect(getTableAttrs(getEditor()!)).toMatchObject([
        { caption: "Fees", showCaption: false },
      ])
    })
    expect(await getCaptionTextarea()).toHaveValue("Fees")
  })

  it("reads a pasted hidden caption back as a boolean", async () => {
    const { getEditor } = renderHarness({ type: "prose", content: [] })
    await waitFor(() => {
      expect(getEditor()).toBeDefined()
    })
    const table = document.createElement("table")
    table.setAttribute("data-show-caption", "false")

    const parseRule = getEditor()!.schema.nodes.table!.spec.parseDOM![0]!

    expect(parseRule.getAttrs?.(table)).toMatchObject({ showCaption: false })
  })

  it("flags an empty caption when the selection leaves a filled table", async () => {
    const { getEditor } = renderHarness({
      type: "prose",
      content: [
        tableContent(""),
        { type: "paragraph", content: [{ type: "text", text: "After" }] },
      ],
    })
    await getCaptionTextarea()

    placeCaretOnText(getEditor()!, "Row 1, A")
    placeCaretOnText(getEditor()!, "After")

    expect(await screen.findByText(TABLE_CAPTION_ERROR)).toBeInTheDocument()
    expect(await getCaptionTextarea()).toHaveAttribute("aria-invalid", "true")

    await userEvent.type(await getCaptionTextarea(), "Fees")
    await waitFor(() => {
      expect(screen.queryByText(TABLE_CAPTION_ERROR)).not.toBeInTheDocument()
    })

    await userEvent.clear(await getCaptionTextarea())
    expect(await screen.findByText(TABLE_CAPTION_ERROR)).toBeInTheDocument()
  })

  it("flags the caption as soon as the author clears it", async () => {
    renderHarness({ type: "prose", content: [tableContent("Fees")] })
    const textarea = await getCaptionTextarea()

    await userEvent.clear(textarea)

    expect(await screen.findByText(TABLE_CAPTION_ERROR)).toBeInTheDocument()
  })

  it("does not flag an empty caption when leaving a table without body text", async () => {
    const { getEditor } = renderHarness({
      type: "prose",
      content: [
        {
          ...tableContent(""),
          content: tableContent("").content.slice(0, 1),
        },
        { type: "paragraph", content: [{ type: "text", text: "After" }] },
      ],
    })
    await getCaptionTextarea()

    placeCaretOnText(getEditor()!, "Column A")
    placeCaretOnText(getEditor()!, "After")

    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByText(TABLE_CAPTION_ERROR)).not.toBeInTheDocument()
  })

  it("flags only empty captions on save and focuses the first", async () => {
    renderHarness({
      type: "prose",
      content: [
        tableContent("Has a caption"),
        { type: "paragraph", content: [{ type: "text", text: "between" }] },
        tableContent(""),
        { type: "paragraph", content: [{ type: "text", text: "between" }] },
        tableContent(LEGACY_REQUIRED_TABLE_CAPTION),
      ],
    })
    const textareas = await screen.findAllByRole("textbox", {
      name: "Table caption",
    })

    let blocked = false
    act(() => {
      blocked = revealEmptyTableCaptions()
    })

    expect(blocked).toBe(true)
    expect(await screen.findAllByText(TABLE_CAPTION_ERROR)).toHaveLength(1)
    expect(textareas[1]).toHaveFocus()
    expect(textareas[2]).not.toHaveAttribute("aria-invalid")
  })

  it("lets save through with legacy default captions", async () => {
    renderHarness({
      type: "prose",
      content: [
        tableContent(LEGACY_DEFAULT_TABLE_CAPTION),
        { type: "paragraph", content: [{ type: "text", text: "between" }] },
        tableContent(LEGACY_REQUIRED_TABLE_CAPTION),
      ],
    })
    await screen.findAllByRole("textbox", { name: "Table caption" })

    expect(revealEmptyTableCaptions()).toBe(false)
    expect(screen.queryByText(TABLE_CAPTION_ERROR)).not.toBeInTheDocument()
  })

  it("lets save through when every caption is filled", async () => {
    renderHarness({ type: "prose", content: [tableContent("Fees")] })
    await getCaptionTextarea()

    expect(revealEmptyTableCaptions()).toBe(false)
    expect(screen.queryByText(TABLE_CAPTION_ERROR)).not.toBeInTheDocument()
  })

  it("shows plain caption text and a disabled switch when read-only", async () => {
    const { getEditor } = renderHarness({
      type: "prose",
      content: [tableContent("Fees")],
    })
    await getCaptionTextarea()

    act(() => {
      getEditor()!.setEditable(false)
    })

    await waitFor(() => {
      expect(screen.getByText("Fees")).toBeInTheDocument()
      expect(
        screen.queryByRole("textbox", { name: "Table caption" }),
      ).not.toBeInTheDocument()
      expect(
        screen.getByRole("checkbox", { name: "Show caption" }),
      ).toBeDisabled()
    })
  })

  it("scopes caption edits to the correct table instance", async () => {
    const { getEditor } = renderHarness({
      type: "prose",
      content: [
        tableContent("First table caption"),
        {
          type: "paragraph",
          content: [{ type: "text", text: "text between tables" }],
        },
        tableContent(""),
      ],
    })

    const textareas = await screen.findAllByRole("textbox", {
      name: "Table caption",
    })
    await userEvent.type(textareas[1]!, "Second table caption")

    expect(getTableCaptions(getEditor()!)).toEqual([
      "First table caption",
      "Second table caption",
    ])
  })

  it("places an expand control to the right of the Show caption switch", async () => {
    // Arrange
    renderHarness({
      type: "prose",
      content: [tableContent("Existing caption")],
    })

    // Act
    const captionButton = await screen.findByRole("checkbox", {
      name: "Show caption",
    })
    const editTableButton = await screen.findByRole("button", {
      name: "Expand table",
    })

    // Assert
    expect(
      captionButton.compareDocumentPosition(editTableButton) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  const twoTableContent = (firstCaption: string, secondCaption: string) => ({
    type: "prose" as const,
    content: [
      tableContent(firstCaption),
      {
        type: "paragraph",
        content: [{ type: "text", text: "between tables" }],
      },
      tableContent(secondCaption),
    ],
  })

  it("expands only the table that was opened", async () => {
    // Arrange
    renderHarness(twoTableContent("First table", "Second table"))

    // Act
    const editButtons = await screen.findAllByRole("button", {
      name: "Expand table",
    })
    await userEvent.click(editButtons[0]!)

    // Assert
    const dialog = await screen.findByRole("dialog", { name: "Expanded table" })
    await waitFor(() => {
      const bounds = dialog.getBoundingClientRect()
      expect(bounds.width).toBeGreaterThan(window.innerWidth * 0.98)
      expect(bounds.height).toBeGreaterThan(window.innerHeight * 0.98)
    })
    const modal = within(dialog)
    expect(modal.getByText("First table")).toBeVisible()
    expect(modal.getByText("Second table")).not.toBeVisible()
    expect(modal.getByText("between tables")).not.toBeVisible()
    expect(modal.getByRole("button", { name: "Bold" })).toBeInTheDocument()
    expect(
      modal.queryByRole("button", { name: "Page toolbar" }),
    ).not.toBeInTheDocument()
    expect(
      modal.queryByRole("button", { name: "Divider" }),
    ).not.toBeInTheDocument()
    expect(
      modal.queryByRole("button", { name: "Delete table" }),
    ).not.toBeInTheDocument()
    expect(
      modal.getByRole("button", { name: "Back to editing" }),
    ).toBeInTheDocument()
    expect(
      modal.queryByRole("button", { name: "Expand table" }),
    ).not.toBeInTheDocument()
    // Two rows on the opened table. Handles sit outside the hidden siblings,
    // so the other table's handles stay in the DOM unless they are filtered.
    await waitFor(() => {
      expect(
        screen.getAllByRole("button", { name: "Drag to reorder row" }),
      ).toHaveLength(2)
    })
  })

  it("keeps the expanded table open when Escape is pressed", async () => {
    // Arrange
    renderHarness(twoTableContent("First table", "Second table"))
    const editButtons = await screen.findAllByRole("button", {
      name: "Expand table",
    })
    await userEvent.click(editButtons[0]!)
    await screen.findByRole("dialog", { name: "Expanded table" })

    // Act
    await userEvent.keyboard("{Escape}")

    // Assert
    expect(
      screen.getByRole("dialog", { name: "Expanded table" }),
    ).toBeInTheDocument()
  })

  it("moves the caret into the table that was expanded", async () => {
    // Arrange
    const { getEditor } = renderHarness(twoTableContent("Keep me", "Leave me"))
    await screen.findByText("Leave me")
    placeCaretOnText(getEditor()!, "between tables")

    // Act
    const editButtons = await screen.findAllByRole("button", {
      name: "Expand table",
    })
    await userEvent.click(editButtons[1]!)

    // Assert
    const dialog = await screen.findByRole("dialog", {
      name: "Expanded table",
    })
    await waitFor(() => {
      const { from, to } = getEditor()!.state.selection
      const second = tableRanges(getEditor()!)[1]
      expect(from).toBeGreaterThanOrEqual(second!.from)
      expect(to).toBeLessThanOrEqual(second!.to)
    })
    const modal = within(dialog)
    expect(modal.getByText("Leave me")).toBeVisible()
    expect(modal.getByText("Keep me")).not.toBeVisible()
    expect(modal.getByText("between tables")).not.toBeVisible()
  })

  it("writes a cell edit into the page while the table is expanded", async () => {
    // Arrange
    const { getEditor } = renderHarness(twoTableContent("Keep me", "Leave me"))
    const editButtons = await screen.findAllByRole("button", {
      name: "Expand table",
    })
    await userEvent.click(editButtons[1]!)
    const dialog = await screen.findByRole("dialog", { name: "Expanded table" })
    await waitFor(() => {
      const { from, to } = getEditor()!.state.selection
      const second = tableRanges(getEditor()!)[1]
      expect(from).toBeGreaterThanOrEqual(second!.from)
      expect(to).toBeLessThanOrEqual(second!.to)
    })

    // Act
    const second = tableRanges(getEditor()!)[1]
    placeCaretOnText(getEditor()!, "Row 1, A", second)
    getEditor()!.commands.insertContent("X")

    // Assert
    await waitFor(() => {
      const texts: string[] = []
      getEditor()!.state.doc.descendants((node) => {
        if (node.type.name === "tableCell") texts.push(node.textContent)
      })
      expect(texts[2]).toContain("X")
    })
    expect(within(dialog).getByText("Keep me")).not.toBeVisible()
    expect(within(dialog).getByText("between tables")).not.toBeVisible()
  })

  it("closes the expanded table and keeps the edit", async () => {
    // Arrange
    const { getEditor } = renderHarness(twoTableContent("Keep me", "Leave me"))
    const editButtons = await screen.findAllByRole("button", {
      name: "Expand table",
    })
    await userEvent.click(editButtons[1]!)
    const dialog = await screen.findByRole("dialog", {
      name: "Expanded table",
    })
    await waitFor(() => {
      const { from, to } = getEditor()!.state.selection
      const second = tableRanges(getEditor()!)[1]
      expect(from).toBeGreaterThanOrEqual(second!.from)
      expect(to).toBeLessThanOrEqual(second!.to)
    })
    const second = tableRanges(getEditor()!)[1]
    placeCaretOnText(getEditor()!, "Row 1, A", second)
    getEditor()!.commands.insertContent("X")
    await waitFor(() => {
      const texts: string[] = []
      getEditor()!.state.doc.descendants((node) => {
        if (node.type.name === "tableCell") texts.push(node.textContent)
      })
      expect(texts[2]).toContain("X")
    })

    // Act
    within(dialog).getByRole("button", { name: "Back to editing" }).click()

    // Assert
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: "Expanded table" }),
      ).not.toBeInTheDocument()
    })
    expect(getTableCaptions(getEditor()!)).toEqual(["Keep me", "Leave me"])
    expect(screen.getByText("Keep me")).toBeVisible()
    expect(screen.getByText("between tables")).toBeVisible()
    expect(screen.getByText("Leave me")).toBeVisible()
    const texts: string[] = []
    getEditor()!.state.doc.descendants((node) => {
      if (node.type.name === "tableCell") texts.push(node.textContent)
    })
    expect(texts[2]).toContain("X")
  })

  it("keeps drag handles beside the table after going back to editing", async () => {
    // Arrange
    renderHarness(twoTableContent("First table", "Second table"))
    const editButtons = await screen.findAllByRole("button", {
      name: "Expand table",
    })
    await userEvent.click(editButtons[0]!)
    const dialog = await screen.findByRole("dialog", { name: "Expanded table" })

    // Act
    within(dialog).getByRole("button", { name: "Back to editing" }).click()

    // Assert
    await waitFor(() => {
      const tables = [...document.querySelectorAll("table")]
      const rowHandles = screen.getAllByRole("button", {
        name: "Drag to reorder row",
      })
      const columnHandles = screen.getAllByRole("button", {
        name: "Drag to reorder column",
      })
      expect(tables).toHaveLength(2)
      for (const table of tables) {
        const tableRect = table.getBoundingClientRect()
        expect(
          rowHandles.some((handle) => {
            const rect = handle.getBoundingClientRect()
            const center = rect.top + rect.height / 2
            return (
              center >= tableRect.top &&
              center <= tableRect.bottom &&
              Math.abs(rect.right - tableRect.left) < 48
            )
          }),
        ).toBe(true)
        expect(
          columnHandles.some((handle) => {
            const rect = handle.getBoundingClientRect()
            const center = rect.left + rect.width / 2
            return (
              center >= tableRect.left &&
              center <= tableRect.right &&
              Math.abs(rect.bottom - tableRect.top) < 48
            )
          }),
        ).toBe(true)
      }
    })
  })

  it("bolds the selected cell text from the expanded toolbar", async () => {
    // Arrange
    const { getEditor } = renderHarness(twoTableContent("Keep me", "Leave me"))
    const editButtons = await screen.findAllByRole("button", {
      name: "Expand table",
    })
    await userEvent.click(editButtons[1]!)
    const dialog = await screen.findByRole("dialog", { name: "Expanded table" })
    const editor = getEditor()!
    const second = tableRanges(editor)[1]
    placeCaretOnText(editor, "Row 1, A", second)
    const from = editor.state.selection.from
    editor.commands.setTextSelection({ from, to: from + "Row 1, A".length })

    // Act
    const bold = within(dialog).getByRole("button", { name: "Bold" })
    const rect = bold.getBoundingClientRect()
    const hit = document.elementFromPoint(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2,
    )
    if (!(hit === bold || (hit && bold.contains(hit)))) {
      throw new Error("Bold is covered, so the toolbar cannot be clicked")
    }
    bold.click()

    // Assert
    await waitFor(() => {
      let bold = false
      getEditor()!.state.doc.descendants((node) => {
        if (node.isText && node.text?.includes("Row 1, A")) {
          bold = node.marks.some((mark) => mark.type.name === "bold")
        }
      })
      expect(bold).toBe(true)
    })
  })

  it("shows table actions for a cell selection inside the expanded table", async () => {
    // Arrange
    const { getEditor } = renderHarness(
      twoTableContent("First table", "Second table"),
    )
    const editButtons = await screen.findAllByRole("button", {
      name: "Expand table",
    })
    await userEvent.click(editButtons[0]!)
    const dialog = await screen.findByRole("dialog", { name: "Expanded table" })

    // Act
    selectCells(getEditor()!, 2, 3)

    // Assert
    const trigger = await within(dialog).findByRole("button", {
      name: "Table actions",
    })
    trigger.click()
    expect(
      await within(dialog).findByRole("button", { name: "Add row below" }),
    ).toBeInTheDocument()
  })

  it("hides table actions while another dialog is open over the expanded table", async () => {
    // Arrange
    const { getEditor } = renderHarness(
      twoTableContent("First table", "Second table"),
    )
    const editButtons = await screen.findAllByRole("button", {
      name: "Expand table",
    })
    await userEvent.click(editButtons[0]!)
    const dialog = await screen.findByRole("dialog", { name: "Expanded table" })
    selectCells(getEditor()!, 2, 3)
    await within(dialog).findByRole("button", { name: "Table actions" })

    // Act
    const otherDialog = document.createElement("div")
    otherDialog.setAttribute("role", "dialog")
    otherDialog.setAttribute("aria-modal", "true")
    document.body.append(otherDialog)

    // Assert
    await waitFor(() => {
      expect(document.querySelector("[data-table-bubble-menu]")).toBeNull()
    })
    otherDialog.remove()
  })

  it("keeps the expanded table open when the overlay is clicked", async () => {
    // Arrange
    renderHarness(twoTableContent("First table", "Second table"))
    const editButtons = await screen.findAllByRole("button", {
      name: "Expand table",
    })
    await userEvent.click(editButtons[0]!)
    await screen.findByRole("dialog", { name: "Expanded table" })
    const overlay = document.querySelector(".chakra-modal__overlay")
    if (!(overlay instanceof HTMLElement)) throw new Error("expected overlay")

    // Act
    overlay.click()

    // Assert
    expect(
      screen.getByRole("dialog", { name: "Expanded table" }),
    ).toBeInTheDocument()
  })

  it("keeps a page control outside the expanded table out of tab order", async () => {
    // Arrange
    renderHarness(twoTableContent("First table", "Second table"), {
      pageAction: "Save page",
    })
    const editButtons = await screen.findAllByRole("button", {
      name: "Expand table",
    })
    await userEvent.click(editButtons[0]!)
    await screen.findByRole("dialog", { name: "Expanded table" })
    const save = [...document.querySelectorAll("button")].find(
      (button) => button.textContent === "Save page",
    )
    if (!save) throw new Error("expected Save page")

    // Act
    for (let tabs = 0; tabs < 12; tabs += 1) {
      await userEvent.tab()
    }

    // Assert
    expect(document.activeElement).not.toBe(save)
  })

  it("hides other content again after the expanded table marker is dropped", async () => {
    // Arrange
    const { getEditor } = renderHarness(
      twoTableContent("First table", "Second table"),
    )
    const editButtons = await screen.findAllByRole("button", {
      name: "Expand table",
    })
    await userEvent.click(editButtons[0]!)
    const dialog = await screen.findByRole("dialog", { name: "Expanded table" })
    const marked = getEditor()!.view.dom.querySelector(
      `[${EXPANDED_TABLE_ATTR}]`,
    )
    if (!(marked instanceof HTMLElement)) throw new Error("expected marker")
    marked.removeAttribute(EXPANDED_TABLE_ATTR)

    // Act
    placeCaretOnText(getEditor()!, "Row 1, A", tableRanges(getEditor()!)[0])
    getEditor()!.commands.insertContent("Q")

    // Assert
    await waitFor(() => {
      expect(within(dialog).getByText("Second table")).not.toBeVisible()
      expect(within(dialog).getByText("between tables")).not.toBeVisible()
    })
  })
})
