// Renders a real TipTap editor (ProseMirror needs a real DOM to construct an
// EditorView), so this runs under Vitest Browser Mode rather than jsdom. See
// the `*.browser.test.{ts,tsx}` convention in apps/studio/vitest.config.ts.
import type { Editor, JSONContent } from "@tiptap/react"
import { ThemeProvider } from "@opengovsg/design-system-react"
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from "@testing-library/react"
import { CellSelection, selectedRect, tableEditingKey } from "@tiptap/pm/tables"
import { EditorContent } from "@tiptap/react"
import { useEffect, useRef, useState } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { userEvent } from "vitest/browser"
import { TableDragHandles } from "~/features/editing-experience/components/TableDragHandles"
import { useTextEditor } from "~/features/editing-experience/hooks/useTextEditor/useTextEditor"
import { theme } from "~/theme"

import { TableBubbleMenu } from "../TableBubbleMenu"
import { clearSelectedCells } from "../TableBubbleMenu.clear"
import {
  duplicateSelectedColumns,
  duplicateSelectedRows,
} from "../TableBubbleMenu.duplicate"

const createSeedTable = (
  caption: string,
  headerBackgroundColor?: string,
): JSONContent => ({
  type: "table",
  attrs: { caption },
  content: [
    {
      type: "tableRow",
      content: ["Column A", "Column B", "Column C"].map((text) => ({
        type: "tableHeader",
        ...(headerBackgroundColor
          ? { attrs: { backgroundColor: headerBackgroundColor } }
          : {}),
        content: [{ type: "paragraph", content: [{ type: "text", text }] }],
      })),
    },
    ...[1, 2].map((row) => ({
      type: "tableRow",
      content: ["A", "B", "C"].map((col) => ({
        type: "tableCell",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: `Row ${row}, ${col}` }],
          },
        ],
      })),
    })),
  ],
})

const SEED_TABLE = createSeedTable("Test table")

const SEED_CONTENT: JSONContent = {
  type: "prose",
  content: [SEED_TABLE],
}

// Two identical 3x3 tables (9 cells each) separated by a paragraph. The
// second table's first body row is cells 12..14 in reading order.
const TWO_TABLES_CONTENT: JSONContent = {
  type: "prose",
  content: [
    createSeedTable("Test table"),
    {
      type: "paragraph",
      content: [{ type: "text", text: "Between tables" }],
    },
    createSeedTable("Second table"),
  ],
}

const textCell = (
  text: string,
  attrs?: { rowspan: number },
  type: "tableCell" | "tableHeader" = "tableCell",
): JSONContent => ({
  type,
  ...(attrs ? { attrs } : {}),
  content: [
    { type: "paragraph", content: text ? [{ type: "text", text }] : [] },
  ],
})

// ISOM-2892: a staff table where the "Class" cell is merged down three rows
// and the third row of the class is a stray row the officer wants gone.
// Reading order: header 0-3, row 1 is 4-7 (4 is "1A"), row 2 is 8-10,
// stray row 3 is 11-13, row 4 is 14-17.
const MERGED_CLASS_CONTENT: JSONContent = {
  type: "prose",
  content: [
    {
      type: "table",
      attrs: { caption: "Teaching staff" },
      content: [
        {
          type: "tableRow",
          content: ["Class", "Subject", "Name", "Email"].map((text) =>
            textCell(text, undefined, "tableHeader"),
          ),
        },
        {
          type: "tableRow",
          content: [
            textCell("1A", { rowspan: 3 }),
            textCell("Form teacher 1"),
            textCell("Teacher 1"),
            textCell("Email 1"),
          ],
        },
        {
          type: "tableRow",
          content: [
            textCell("Form teacher 2"),
            textCell("Teacher 2"),
            textCell("Email 2"),
          ],
        },
        {
          type: "tableRow",
          content: [textCell(""), textCell(""), textCell("")],
        },
        {
          type: "tableRow",
          content: [
            textCell("1B"),
            textCell("Form teacher 3"),
            textCell("Teacher 3"),
            textCell("Email 3"),
          ],
        },
      ],
    },
  ],
}

const spanCell = (
  text: string,
  attrs: { colspan?: number; rowspan?: number } = {},
): JSONContent => ({
  type: "tableCell",
  attrs: { colspan: 1, rowspan: 1, ...attrs },
  content: [
    { type: "paragraph", content: text ? [{ type: "text", text }] : [] },
  ],
})

// ISOM-2892 (found on the Vercel preview): six columns, with two-column-wide
// cells running through the stray row. Reading order: header 0-5, row 1 is
// 6-9, row 2 is 10-14 (14 is "I"), stray row 3 is 15 ("J"), row 4 is 16-21.
const WIDE_MERGED_CONTENT: JSONContent = {
  type: "prose",
  content: [
    {
      type: "table",
      attrs: { caption: "Wide merged cells" },
      content: [
        {
          type: "tableRow",
          content: ["1", "2", "3", "4", "5", "6"].map((text) =>
            textCell(text, undefined, "tableHeader"),
          ),
        },
        {
          type: "tableRow",
          content: [
            spanCell("A", { colspan: 2 }),
            spanCell("B", { colspan: 2 }),
            spanCell("C"),
            spanCell("D"),
          ],
        },
        {
          type: "tableRow",
          content: [
            spanCell("E", { rowspan: 2 }),
            spanCell("F", { rowspan: 2 }),
            spanCell("G", { colspan: 2, rowspan: 2 }),
            spanCell("H", { rowspan: 2 }),
            spanCell("I"),
          ],
        },
        { type: "tableRow", content: [spanCell("J")] },
        {
          type: "tableRow",
          content: ["K", "L", "M", "N", "O", "P"].map((text) => spanCell(text)),
        },
      ],
    },
  ],
}

// "A" spans two columns, so a selection from "B" down to "F" has a left edge
// that cuts through "A". The table library refuses to merge it.
const CLIPPED_MERGE_CONTENT: JSONContent = {
  type: "prose",
  content: [
    {
      type: "table",
      attrs: { caption: "Selection cuts a merged cell" },
      content: [
        {
          type: "tableRow",
          content: ["1", "2", "3"].map((text) =>
            textCell(text, undefined, "tableHeader"),
          ),
        },
        {
          type: "tableRow",
          content: [spanCell("A", { colspan: 2 }), spanCell("B")],
        },
        {
          type: "tableRow",
          content: [
            spanCell("C", { rowspan: 2 }),
            spanCell("D"),
            spanCell("E"),
          ],
        },
        { type: "tableRow", content: [spanCell("F", { colspan: 2 })] },
      ],
    },
  ],
}

// Header cells only hold paragraphs, but body cells can hold lists. Reading
// order: header row 0-1, then header "Row" 2 beside the list 3, then 4-5.
const LIST_BESIDE_HEADERS_CONTENT: JSONContent = {
  type: "prose",
  content: [
    {
      type: "table",
      attrs: { caption: "List beside header cells" },
      content: [
        {
          type: "tableRow",
          content: [
            textCell("1", undefined, "tableHeader"),
            textCell("2", undefined, "tableHeader"),
          ],
        },
        {
          type: "tableRow",
          content: [
            textCell("Row", undefined, "tableHeader"),
            {
              type: "tableCell",
              content: [
                {
                  type: "unorderedList",
                  content: [
                    {
                      type: "listItem",
                      content: [
                        {
                          type: "paragraph",
                          content: [{ type: "text", text: "Item" }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          type: "tableRow",
          content: [
            textCell("Last", undefined, "tableHeader"),
            textCell("Text"),
          ],
        },
      ],
    },
  ],
}

// Cell start position for CellSelection.create (must resolve to tableRow, not cell content).
const nthCellPos = (editor: Editor, index: number): number => {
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

// Selects cells [startIndex, endIndex] in reading order inside act().
const selectCells = (editor: Editor, startIndex: number, endIndex: number) => {
  const anchorCell = nthCellPos(editor, startIndex)
  const headCell = nthCellPos(editor, endIndex)
  act(() => {
    editor.chain().focus().setCellSelection({ anchorCell, headCell }).run()
  })
}

const selectRowAtCell = (editor: Editor, cellIndex: number) => {
  const cellPos = nthCellPos(editor, cellIndex)
  act(() => {
    editor.view.dispatch(
      editor.state.tr.setSelection(
        CellSelection.rowSelection(editor.state.doc.resolve(cellPos)),
      ),
    )
  })
}

const selectColumnAtCell = (editor: Editor, cellIndex: number) => {
  const cellPos = nthCellPos(editor, cellIndex)
  act(() => {
    editor.view.dispatch(
      editor.state.tr.setSelection(
        CellSelection.colSelection(editor.state.doc.resolve(cellPos)),
      ),
    )
  })
}

const activateTableBubbleMenu = async (
  findByRole: (role: string, options: { name: string }) => Promise<HTMLElement>,
) => {
  const trigger = await findByRole("button", { name: "Table actions" })
  act(() => {
    trigger.click()
  })
}

const tabToTableActionsTrigger = async (
  editor: Editor,
  findByRole: (role: string, options: { name: string }) => Promise<HTMLElement>,
  { expectInactive = true }: { expectInactive?: boolean } = {},
) => {
  const trigger = await findByRole("button", { name: "Table actions" })
  expect(editor.view.dom.contains(document.activeElement)).toBe(true)

  for (
    let tabs = 0;
    tabs < 10 && document.activeElement !== trigger;
    tabs += 1
  ) {
    await userEvent.tab()
  }

  expect(document.activeElement).toBe(trigger)
  if (expectInactive) {
    expect(trigger).toHaveAttribute("aria-pressed", "false")
  }
  return trigger
}

const expectKeyboardActivationOpensMenu = async ({
  editor,
  findByRole,
  findByText,
  queryByText,
  activationKey,
}: {
  editor: Editor
  findByRole: (role: string, options: { name: string }) => Promise<HTMLElement>
  findByText: (text: string) => Promise<HTMLElement>
  queryByText: (text: string) => HTMLElement | null
  activationKey: "{Enter}" | "{Space}"
}) => {
  // Arrange
  selectCells(editor, 3, 5)
  const trigger = await tabToTableActionsTrigger(editor, findByRole)

  // Assert: pre-activation
  expect(trigger).toBeTruthy()
  expect(document.activeElement).toBe(trigger)
  expect(queryByText("Delete row")).toBeNull()

  // Act
  await userEvent.keyboard(activationKey)

  // Assert
  expect(editor.view.dom.contains(document.activeElement)).toBe(true)
  expect(await findByText("Delete row")).toBeTruthy()
}

const Harness = ({
  onReady,
  showMenu = true,
  data = SEED_CONTENT,
}: {
  onReady: (editor: Editor) => void
  showMenu?: boolean
  data?: JSONContent
}) => {
  const editor = useTextEditor({ data, handleChange: () => null })
  useEffect(() => {
    if (editor) onReady(editor)
  }, [editor, onReady])
  return (
    <>
      {editor && showMenu && <TableBubbleMenu editor={editor} />}
      {editor && <EditorContent editor={editor} />}
    </>
  )
}

const renderHarness = async (data: JSONContent = SEED_CONTENT) => {
  let editor: Editor | undefined
  let setShowMenu: ((showMenu: boolean) => void) | undefined

  const ControlledHarness = () => {
    const [showMenu, setShowMenuState] = useState(true)
    setShowMenu = setShowMenuState
    return (
      <Harness onReady={(e) => (editor = e)} showMenu={showMenu} data={data} />
    )
  }

  const utils = render(
    <ThemeProvider theme={theme}>
      <ControlledHarness />
    </ThemeProvider>,
  )
  await waitFor(() => {
    if (!editor || !setShowMenu) throw new Error("editor not ready")
  })
  // Non-null by the waitFor above.
  return {
    ...utils,
    editor: editor!,
    setShowMenu: (showMenu: boolean) => {
      setShowMenu!(showMenu)
    },
  }
}

// Mounts the bubble menu alongside the drag handles the way the real editor
// does in `form-builder/renderers/TipTapEditor/components.tsx`, including the
// `isDragReordering` wiring that lets a drag withhold the menu.
const renderWithDragHandles = async () => {
  let editor: Editor | undefined

  const DragHandlesHarness = () => {
    const e = useTextEditor({ data: SEED_CONTENT, handleChange: () => null })
    const containerRef = useRef<HTMLDivElement>(null)
    const [isDragReordering, setIsDragReordering] = useState(false)
    useEffect(() => {
      if (e) editor = e
    }, [e])
    return (
      <div ref={containerRef} style={{ position: "relative" }}>
        {e && (
          <TableBubbleMenu editor={e} isDragReordering={isDragReordering} />
        )}
        {e && (
          <TableDragHandles
            editor={e}
            containerRef={containerRef}
            onDragStateChange={setIsDragReordering}
          />
        )}
        {e && <EditorContent editor={e} />}
      </div>
    )
  }

  const utils = render(
    <ThemeProvider theme={theme}>
      <DragHandlesHarness />
    </ThemeProvider>,
  )
  await waitFor(() => {
    if (!editor) throw new Error("editor not ready")
  })
  // Non-null by the waitFor above.
  return { ...utils, editor: editor! }
}

// First-row cell text contents in left-to-right order, used to assert
// column reordering after Move left/right.
const firstRowTexts = (editor: Editor): string[] => {
  const texts: string[] = []
  let foundTable = false
  editor.state.doc.descendants((node) => {
    if (foundTable) return false
    if (node.type.name !== "table") return true
    foundTable = true
    const firstRow = node.child(0)
    firstRow.forEach((cell) => {
      texts.push(cell.textContent)
    })
    return false
  })
  return texts
}

// Cell text contents for the nth table row (0-indexed), left-to-right.
const rowTextsAt = (editor: Editor, rowIndex: number): string[] => {
  const texts: string[] = []
  let foundTable = false
  editor.state.doc.descendants((node) => {
    if (foundTable) return false
    if (node.type.name !== "table") return true
    foundTable = true
    const row = node.child(rowIndex)
    row.forEach((cell) => {
      texts.push(cell.textContent)
    })
    return false
  })
  return texts
}

const tableRowCount = (editor: Editor): number => {
  let count = 0
  editor.state.doc.descendants((node) => {
    if (node.type.name !== "table") return true
    count = node.childCount
    return false
  })
  return count
}

const tableColumnCount = (editor: Editor): number => {
  let count = 0
  editor.state.doc.descendants((node) => {
    if (node.type.name !== "table") return true
    count = node.child(0).childCount
    return false
  })
  return count
}

const rowCellCount = (editor: Editor, rowIndex: number): number => {
  let count = 0
  let foundTable = false
  editor.state.doc.descendants((node) => {
    if (foundTable) return false
    if (node.type.name !== "table") return true
    foundTable = true
    count = node.child(rowIndex).childCount
    return false
  })
  return count
}

const rowColwidthsAt = (
  editor: Editor,
  rowIndex: number,
): (number[] | null)[] => {
  const widths: (number[] | null)[] = []
  let foundTable = false
  editor.state.doc.descendants((node) => {
    if (foundTable) return false
    if (node.type.name !== "table") return true
    foundTable = true
    node.child(rowIndex).forEach((cell) => {
      widths.push((cell.attrs.colwidth as number[] | null) ?? null)
    })
    return false
  })
  return widths
}

const setMergedCellColwidth = (editor: Editor, colwidth: number[]) => {
  let cellPos: number | null = null
  editor.state.doc.descendants((node, pos) => {
    if (cellPos !== null) return false
    if (node.type.name !== "tableCell" && node.type.name !== "tableHeader") {
      return true
    }
    if (
      (node.attrs.colspan as number) > 1 ||
      (node.attrs.rowspan as number) > 1
    ) {
      cellPos = pos
      return false
    }
    return true
  })
  if (cellPos === null) throw new Error("merged cell not found")
  const pos = cellPos
  const node = editor.state.doc.nodeAt(pos)
  if (!node) throw new Error("merged cell not found")
  act(() => {
    editor.view.dispatch(
      editor.state.tr.setNodeMarkup(pos, undefined, {
        ...node.attrs,
        colwidth,
      }),
    )
  })
}

const columnCellTypesAt = (editor: Editor, colIndex: number): string[] => {
  const types: string[] = []
  let foundTable = false
  editor.state.doc.descendants((node) => {
    if (foundTable) return false
    if (node.type.name !== "table") return true
    foundTable = true
    for (let row = 0; row < node.childCount; row++) {
      types.push(node.child(row).child(colIndex).type.name)
    }
    return false
  })
  return types
}

const cellIndexAtPos = (editor: Editor, cellPos: number): number => {
  let seen = 0
  let found = -1
  editor.state.doc.descendants((node, pos) => {
    if (found !== -1) return false
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      if (pos === cellPos) {
        found = seen
        return false
      }
      seen += 1
    }
    return true
  })
  if (found === -1)
    throw new Error(`Could not find cell at position ${cellPos}`)
  return found
}

const cellSelectionIndices = (
  editor: Editor,
): { start: number; end: number } | null => {
  const { selection } = editor.state
  if (!(selection instanceof CellSelection)) return null
  const anchor = cellIndexAtPos(editor, selection.$anchorCell.pos)
  const head = cellIndexAtPos(editor, selection.$headCell.pos)
  return { start: Math.min(anchor, head), end: Math.max(anchor, head) }
}

const cellBlockCountAt = (editor: Editor, cellIndex: number): number => {
  const cell = editor.state.doc.nodeAt(nthCellPos(editor, cellIndex))
  return cell?.childCount ?? 0
}

const insertParagraphInCell = (
  editor: Editor,
  cellIndex: number,
  text: string,
) => {
  const cellPos = nthCellPos(editor, cellIndex)
  const cell = editor.state.doc.nodeAt(cellPos)
  if (!cell) throw new Error(`Could not find cell at index ${cellIndex}`)
  const insertPos = cellPos + cell.nodeSize - 1
  act(() => {
    editor
      .chain()
      .focus()
      .insertContentAt(insertPos, {
        type: "paragraph",
        content: [{ type: "text", text }],
      })
      .run()
  })
}

describe("TableBubbleMenu", () => {
  afterEach(() => {
    cleanup()
  })

  it("shows row actions (including Delete row) when a body row is selected", async () => {
    // Arrange
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()
    selectCells(editor, 3, 5) // the full body row (not the first row)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(queryByText("Header row")).toBeNull()
    expect(await findByText("Add row above")).toBeTruthy()
    expect(await findByText("Duplicate row")).toBeTruthy()
    expect(await findByText("Move up")).toBeTruthy()
    expect(await findByText("Move down")).toBeTruthy()
    expect(await findByText("Delete row")).toBeTruthy()
    expect(await findByText("Merge cells")).toBeTruthy()
  })

  it("shows Merge cells for a full row selection", async () => {
    // Arrange
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()
    selectCells(editor, 3, 5) // first body row: cells 3-5

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(await findByText("Delete row")).toBeTruthy()
    expect(await findByText("Merge cells")).toBeTruthy()
    expect(queryByText("Split cell")).toBeNull()
  })

  it("hides Merge cells and refuses the command for two full rows", async () => {
    // Arrange
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()
    selectCells(editor, 3, 8)

    // Act
    await activateTableBubbleMenu(findByRole)
    let merged = false
    act(() => {
      merged = editor.chain().focus().mergeCells().run()
    })

    // Assert
    expect(await findByText("Delete row")).toBeTruthy()
    expect(queryByText("Merge cells")).toBeNull()
    expect(merged).toBe(false)
    expect(rowCellCount(editor, 1)).toBe(3)
    expect(rowCellCount(editor, 2)).toBe(3)
  })

  it("hides Merge cells and refuses the command for two full columns", async () => {
    // Arrange
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()
    selectCells(editor, 0, 7)

    // Act
    await activateTableBubbleMenu(findByRole)
    let merged = false
    act(() => {
      merged = editor.chain().focus().mergeCells().run()
    })

    // Assert
    expect(await findByText("Delete column")).toBeTruthy()
    expect(queryByText("Merge cells")).toBeNull()
    expect(merged).toBe(false)
    expect(tableColumnCount(editor)).toBe(3)
    expect(rowCellCount(editor, 0)).toBe(3)
  })

  it("shows Merge cells for a full column selection", async () => {
    // Arrange
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()
    selectCells(editor, 1, 7) // column B (header + both body rows)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(await findByText("Delete column")).toBeTruthy()
    expect(await findByText("Merge cells")).toBeTruthy()
    expect(queryByText("Split cell")).toBeNull()
  })

  it("merges a stray row into the row above beside a taller merged cell (ISOM-2892)", async () => {
    // Arrange
    const { editor, findByText, findByRole } =
      await renderHarness(MERGED_CLASS_CONTENT)
    selectCells(editor, 8, 13) // row 2 and the stray row, beside "1A"

    // Act
    await activateTableBubbleMenu(findByRole)
    const merge = await findByText("Merge cells")
    act(() => {
      merge.click()
    })

    // Assert: the stray row is gone, "1A" now spans the two rows left, and
    // no row is saved without cells.
    const json = editor.getJSON()
    const rows = (json.content?.[0]?.content ?? []) as JSONContent[]
    expect(rows).toHaveLength(4)
    expect(rows.every((row) => (row.content?.length ?? 0) > 0)).toBe(true)
    expect(rows[1]?.content?.[0]?.attrs?.rowspan).toBe(2)
    expect(rowTextsAt(editor, 3)).toEqual([
      "1B",
      "Form teacher 3",
      "Teacher 3",
      "Email 3",
    ])
  })

  const mergeStrayRowByColumn = (editor: Editor) => {
    // Each merge removes one stray cell, so the stray row's cells shift left.
    for (const upperIndex of [8, 9, 10]) {
      selectCells(editor, upperIndex, 11)
      act(() => {
        editor.chain().focus().mergeCells().run()
      })
    }
  }

  it("removes the stray row after merging it one column at a time (ISOM-2892)", async () => {
    // Arrange
    const { editor } = await renderHarness(MERGED_CLASS_CONTENT)

    // Act: the third merge (Email) empties the stray row
    mergeStrayRowByColumn(editor)

    // Assert
    const rows = (editor.getJSON().content?.[0]?.content ?? []) as JSONContent[]
    expect(rows).toHaveLength(4)
    expect(rows[1]?.content?.[0]?.attrs?.rowspan).toBe(2)
    expect(
      rows[2]?.content?.map(
        (cell) => (cell.attrs?.rowspan as number | undefined) ?? 1,
      ),
    ).toEqual([1, 1, 1])
    expect(rowTextsAt(editor, 2)).toEqual([
      "Form teacher 2",
      "Teacher 2",
      "Email 2",
    ])
  })

  it("undoes the merge and the row removal in one step (ISOM-2892)", async () => {
    // Arrange
    const { editor } = await renderHarness(MERGED_CLASS_CONTENT)
    mergeStrayRowByColumn(editor)

    // Act
    act(() => {
      editor.commands.undo()
    })

    // Assert: only the last merge is undone, so the stray row is back with
    // its one remaining cell
    expect(tableRowCount(editor)).toBe(5)
    expect(rowCellCount(editor, 3)).toBe(1)
  })

  it("keeps the column count when the removed row runs beside wide merged cells (ISOM-2892)", async () => {
    // Arrange
    const { editor } = await renderHarness(WIDE_MERGED_CONTENT)
    selectCells(editor, 14, 15) // "I" and the stray "J" below it

    // Act
    act(() => {
      editor.chain().focus().mergeCells().run()
    })

    // Assert: the stray row is gone, every cell is one row tall again, and
    // no column was added to repair the table
    const rows = (editor.getJSON().content?.[0]?.content ?? []) as JSONContent[]
    expect(rows).toHaveLength(4)
    expect(tableColumnCount(editor)).toBe(6)
    expect(
      rows[2]?.content?.map(
        (cell) => (cell.attrs?.rowspan as number | undefined) ?? 1,
      ),
    ).toEqual([1, 1, 1, 1, 1])
    expect(rowTextsAt(editor, 2)).toEqual(["E", "F", "G", "H", "IJ"])
  })

  it("hides Merge cells when the selection cuts through a merged cell", async () => {
    // Arrange
    const { editor, findByText, findByRole, queryByText } = await renderHarness(
      CLIPPED_MERGE_CONTENT,
    )
    selectCells(editor, 4, 8) // "B" down to "F"; the left edge cuts "A"

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(await findByText("Clear contents")).toBeTruthy()
    expect(queryByText("Merge cells")).toBeNull()
  })

  it.each([
    { name: "header row", start: 1, end: 3 },
    { name: "header column", start: 2, end: 3 },
  ])(
    "hides Merge cells and refuses the command when a list would merge into a $name cell",
    async ({ start, end }) => {
      // Arrange
      const { editor, findByText, findByRole, queryByText } =
        await renderHarness(LIST_BESIDE_HEADERS_CONTENT)
      selectCells(editor, start, end)
      const before = editor.getJSON()

      // Act
      await activateTableBubbleMenu(findByRole)
      let merged = true
      act(() => {
        merged = editor.chain().focus().mergeCells().run()
      })

      // Assert
      expect(merged).toBe(false)
      expect(editor.getJSON()).toEqual(before)
      expect(await findByText("Clear contents")).toBeTruthy()
      expect(queryByText("Merge cells")).toBeNull()
    },
  )

  it("still merges text into a header cell", async () => {
    // Arrange
    const { editor } = await renderHarness(LIST_BESIDE_HEADERS_CONTENT)
    selectCells(editor, 4, 5) // header "Last" and the text beside it

    // Act
    act(() => {
      editor.chain().focus().mergeCells().run()
    })

    // Assert
    expect(rowTextsAt(editor, 2)).toEqual(["LastText"])
  })

  it("still merges a list into a body cell", async () => {
    // Arrange
    const { editor } = await renderHarness(LIST_BESIDE_HEADERS_CONTENT)
    selectCells(editor, 3, 5) // the list and the text below it

    // Act
    act(() => {
      editor.chain().focus().mergeCells().run()
    })

    // Assert
    expect(rowTextsAt(editor, 1)).toEqual(["Row", "ItemText"])
  })

  it("splits a cell created by merging a full row", async () => {
    // Arrange
    const { editor, findByText, findByRole } = await renderHarness()
    selectCells(editor, 3, 5)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    expect(rowCellCount(editor, 1)).toBe(1)

    // Act
    await activateTableBubbleMenu(findByRole)
    const split = await findByText("Split cell")
    expect(await findByText("Delete row")).toBeTruthy()
    act(() => {
      split.click()
    })

    // Assert
    expect(rowCellCount(editor, 1)).toBe(3)
  })

  it("splits a cell created by merging a full column", async () => {
    // Arrange
    const { editor, findByText, findByRole } = await renderHarness()
    selectCells(editor, 1, 7)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    expect(rowCellCount(editor, 1)).toBe(2)
    expect(rowCellCount(editor, 2)).toBe(2)

    // Act
    await activateTableBubbleMenu(findByRole)
    const split = await findByText("Split cell")
    expect(await findByText("Delete column")).toBeTruthy()
    act(() => {
      split.click()
    })

    // Assert
    expect(rowCellCount(editor, 0)).toBe(3)
    expect(rowCellCount(editor, 1)).toBe(3)
    expect(rowCellCount(editor, 2)).toBe(3)
  })

  it("splits a cell created by merging the only row of a table", async () => {
    // Arrange: 1×2 table; full selection is kind "table", not "row"
    const { editor, findByText, findByRole } = await renderHarness({
      type: "prose",
      content: [
        {
          type: "table",
          attrs: { caption: "One row" },
          content: [
            {
              type: "tableRow",
              content: ["A", "B"].map((text) => ({
                type: "tableCell",
                content: [
                  { type: "paragraph", content: [{ type: "text", text }] },
                ],
              })),
            },
          ],
        },
      ],
    })
    selectCells(editor, 0, 1)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    expect(rowCellCount(editor, 0)).toBe(1)

    // Act
    await activateTableBubbleMenu(findByRole)
    const split = await findByText("Split cell")
    expect(await findByText("Delete table")).toBeTruthy()
    act(() => {
      split.click()
    })

    // Assert
    expect(rowCellCount(editor, 0)).toBe(2)
  })

  it("shows Header row/column only for the exact top row / leftmost column", async () => {
    const { editor, findByRole, queryByRole } = await renderHarness()

    // Arrange: body row, not the top row
    selectCells(editor, 3, 5)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(queryByRole("switch", { name: "Header row" })).toBeNull()

    // Arrange: exact header / top row
    selectCells(editor, 0, 2)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(await findByRole("switch", { name: "Header row" })).toBeChecked()

    // Arrange: top row + body row (overlaps top row but is not exactly it)
    selectCells(editor, 0, 5)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(queryByRole("switch", { name: "Header row" })).toBeNull()

    // Arrange: middle column, not the leftmost column
    selectCells(editor, 1, 7)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(queryByRole("switch", { name: "Header column" })).toBeNull()

    // Arrange: exact leftmost column
    selectCells(editor, 0, 6)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(
      await findByRole("switch", { name: "Header column" }),
    ).not.toBeChecked()

    // Arrange: leftmost + next column (overlaps leftmost but is not exactly it)
    selectCells(editor, 0, 7)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(queryByRole("switch", { name: "Header column" })).toBeNull()
  })

  it("moves a multi-column selection as a block (A,B → right becomes C,A,B)", async () => {
    // Arrange
    const { editor, findByText, findByRole } = await renderHarness()
    selectCells(editor, 0, 7) // full columns A+B
    await activateTableBubbleMenu(findByRole)
    expect(firstRowTexts(editor)).toEqual(["Column A", "Column B", "Column C"])
    const moveRight = await findByText("Move right")

    // Act
    act(() => {
      moveRight.click()
    })

    // Assert
    expect(firstRowTexts(editor)).toEqual(["Column C", "Column A", "Column B"])
  })

  it("duplicates a body row immediately below with the same cell content", async () => {
    // Arrange
    const { editor } = await renderHarness()
    selectCells(editor, 3, 5) // first body row: cells 3-5 ("Row 1, A/B/C")
    expect(tableRowCount(editor)).toBe(3)
    expect(rowTextsAt(editor, 1)).toEqual(["Row 1, A", "Row 1, B", "Row 1, C"])

    // Act
    act(() => {
      duplicateSelectedRows(editor)
    })

    // Assert
    expect(tableRowCount(editor)).toBe(4)
    expect(rowTextsAt(editor, 1)).toEqual(["Row 1, A", "Row 1, B", "Row 1, C"])
    expect(rowTextsAt(editor, 2)).toEqual(["Row 1, A", "Row 1, B", "Row 1, C"])
    expect(rowTextsAt(editor, 3)).toEqual(["Row 2, A", "Row 2, B", "Row 2, C"])
  })

  it("duplicates a multi-row selection as a contiguous block", async () => {
    // Arrange
    const { editor } = await renderHarness()
    selectCells(editor, 3, 8) // both body rows: cells 3-8
    expect(tableRowCount(editor)).toBe(3)

    // Act
    act(() => {
      duplicateSelectedRows(editor)
    })

    // Assert
    expect(tableRowCount(editor)).toBe(5)
    expect(rowTextsAt(editor, 1)).toEqual(["Row 1, A", "Row 1, B", "Row 1, C"])
    expect(rowTextsAt(editor, 2)).toEqual(["Row 2, A", "Row 2, B", "Row 2, C"])
    expect(rowTextsAt(editor, 3)).toEqual(["Row 1, A", "Row 1, B", "Row 1, C"])
    expect(rowTextsAt(editor, 4)).toEqual(["Row 2, A", "Row 2, B", "Row 2, C"])
  })

  it("duplicates a column immediately to the right with the same cell content", async () => {
    // Arrange
    const { editor } = await renderHarness()
    selectCells(editor, 1, 7) // column B: header cell 1 + body cells 4 and 7
    expect(tableColumnCount(editor)).toBe(3)
    expect(firstRowTexts(editor)).toEqual(["Column A", "Column B", "Column C"])

    // Act
    act(() => {
      duplicateSelectedColumns(editor)
    })

    // Assert
    expect(tableColumnCount(editor)).toBe(4)
    expect(firstRowTexts(editor)).toEqual([
      "Column A",
      "Column B",
      "Column B",
      "Column C",
    ])
    expect(rowTextsAt(editor, 1)).toEqual([
      "Row 1, A",
      "Row 1, B",
      "Row 1, B",
      "Row 1, C",
    ])
  })

  it("duplicates a multi-column selection as a contiguous block", async () => {
    // Arrange
    const { editor } = await renderHarness()
    selectCells(editor, 0, 7) // columns A+B
    expect(firstRowTexts(editor)).toEqual(["Column A", "Column B", "Column C"])

    // Act
    act(() => {
      duplicateSelectedColumns(editor)
    })

    // Assert
    expect(tableColumnCount(editor)).toBe(5)
    expect(firstRowTexts(editor)).toEqual([
      "Column A",
      "Column B",
      "Column A",
      "Column B",
      "Column C",
    ])
  })

  it("duplicates a row that contains a horizontal merge", async () => {
    // Arrange
    const { editor } = await renderHarness()
    selectCells(editor, 3, 4)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    const sourceRowTexts = rowTextsAt(editor, 1)
    expect(rowCellCount(editor, 1)).toBe(2)
    selectCells(editor, 3, 4)

    // Act
    act(() => {
      duplicateSelectedRows(editor)
    })

    // Assert
    expect(tableRowCount(editor)).toBe(4)
    expect(rowCellCount(editor, 1)).toBe(2)
    expect(rowCellCount(editor, 2)).toBe(2)
    expect(rowTextsAt(editor, 1)).toEqual(sourceRowTexts)
    expect(rowTextsAt(editor, 2)).toEqual(sourceRowTexts)
    expect(rowTextsAt(editor, 3)).toEqual(["Row 2, A", "Row 2, B", "Row 2, C"])
  })

  it("duplicates a column that contains a vertical merge", async () => {
    // Arrange
    const { editor } = await renderHarness()
    selectCells(editor, 3, 6)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    expect(tableColumnCount(editor)).toBe(3)
    expect(rowCellCount(editor, 1)).toBe(3)
    expect(rowCellCount(editor, 2)).toBe(2)
    selectCells(editor, 0, 3)

    // Act
    act(() => {
      duplicateSelectedColumns(editor)
    })

    // Assert
    expect(tableColumnCount(editor)).toBe(4)
    expect(firstRowTexts(editor)).toEqual([
      "Column A",
      "Column A",
      "Column B",
      "Column C",
    ])
    expect(rowCellCount(editor, 1)).toBe(4)
    expect(rowCellCount(editor, 2)).toBe(2)

    const [originalMerged, duplicatedMerged] = rowTextsAt(editor, 1)
    expect(duplicatedMerged).toBe(originalMerged)
    expect(originalMerged).toContain("Row 1, A")
    expect(originalMerged).toContain("Row 2, A")

    const { left, right, top, bottom } = selectedRect(editor.state)
    expect({ left, right, top, bottom }).toEqual({
      left: 1,
      right: 2,
      top: 0,
      bottom: 3,
    })
  })

  it("withholds Duplicate row for header row selections", async () => {
    // Arrange
    const { editor, findByRole, queryByText } = await renderHarness()
    selectCells(editor, 0, 2)
    await activateTableBubbleMenu(findByRole)

    // Assert: menu
    expect(queryByText("Duplicate row")).toBeNull()

    // Act
    act(() => {
      duplicateSelectedRows(editor)
    })

    // Assert: table unchanged
    expect(tableRowCount(editor)).toBe(3)
  })

  it("withholds Duplicate column for header column selections", async () => {
    // Arrange
    const { editor, findByRole, queryByText } = await renderHarness()
    act(() => {
      editor.chain().focus().toggleHeaderColumn().run()
    })
    selectCells(editor, 0, 6)
    await activateTableBubbleMenu(findByRole)

    // Assert: menu
    expect(queryByText("Duplicate column")).toBeNull()

    // Act
    act(() => {
      duplicateSelectedColumns(editor)
    })

    // Assert: table unchanged
    expect(tableColumnCount(editor)).toBe(3)
  })

  it("clears every cell in a selected row without removing the row", async () => {
    // Arrange
    const { editor, findByText, findByRole } = await renderHarness()

    // Act
    selectCells(editor, 3, 5)

    // Assert
    expect(rowTextsAt(editor, 1)).toEqual(["Row 1, A", "Row 1, B", "Row 1, C"])

    // Arrange
    await activateTableBubbleMenu(findByRole)

    const clearRow = await findByText("Clear contents")

    // Act
    act(() => {
      clearRow.click()
    })

    // Assert
    expect(tableRowCount(editor)).toBe(3)
    expect(rowTextsAt(editor, 1)).toEqual(["", "", ""])
    expect(rowTextsAt(editor, 2)).toEqual(["Row 2, A", "Row 2, B", "Row 2, C"])
  })

  it("clears every cell in a selected column without removing the column", async () => {
    // Arrange
    const { editor, findByText, findByRole } = await renderHarness()

    // Act
    selectCells(editor, 1, 7)

    // Assert
    expect(firstRowTexts(editor)).toEqual(["Column A", "Column B", "Column C"])
    expect(rowTextsAt(editor, 1)).toEqual(["Row 1, A", "Row 1, B", "Row 1, C"])

    // Arrange
    await activateTableBubbleMenu(findByRole)

    const clearColumn = await findByText("Clear contents")

    // Act
    act(() => {
      clearColumn.click()
    })

    // Assert
    expect(tableColumnCount(editor)).toBe(3)
    expect(firstRowTexts(editor)).toEqual(["Column A", "", "Column C"])
    expect(rowTextsAt(editor, 1)).toEqual(["Row 1, A", "", "Row 1, C"])
    expect(rowTextsAt(editor, 2)).toEqual(["Row 2, A", "", "Row 2, C"])
  })

  it("clears header row content while keeping the header row", async () => {
    // Arrange
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()

    // Act
    selectCells(editor, 0, 2)

    // Assert
    expect(firstRowTexts(editor)).toEqual(["Column A", "Column B", "Column C"])

    // Arrange
    await activateTableBubbleMenu(findByRole)

    const clearRow = await findByText("Clear contents")

    // Act
    act(() => {
      clearRow.click()
    })

    // Assert
    expect(tableRowCount(editor)).toBe(3)
    expect(firstRowTexts(editor)).toEqual(["", "", ""])

    // Header axes withhold Delete row even after clearing.
    // Arrange
    selectCells(editor, 0, 2)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(await findByText("Clear contents")).toBeTruthy()
    expect(queryByText("Delete row")).toBeNull()
  })

  it("withholds Add above, Delete and Move when selection includes header row", async () => {
    const { editor, findByText, findByRole, queryByText, queryByRole } =
      await renderHarness()

    // Arrange: full header row
    selectCells(editor, 0, 2)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    const headerToggle = await findByRole("switch", { name: "Header row" })
    expect(headerToggle).toBeChecked()
    expect(queryByText("Add row above")).toBeNull()
    expect(await findByText("Add row below")).toBeTruthy()
    expect(queryByText("Delete row")).toBeNull()
    expect(queryByText("Duplicate row")).toBeNull()
    expect(queryByText("Move up")).toBeNull()
    expect(queryByText("Move down")).toBeNull()

    // Arrange: header row + body row
    selectCells(editor, 0, 5)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(queryByRole("switch", { name: "Header row" })).toBeNull()
    expect(queryByText("Add row above")).toBeNull()
    expect(queryByText("Delete row")).toBeNull()
    expect(queryByText("Duplicate row")).toBeNull()
    expect(queryByText("Move up")).toBeNull()
    expect(queryByText("Move down")).toBeNull()
  })

  it("refreshes row actions when header row is toggled off without reselecting", async () => {
    // Arrange
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()
    selectCells(editor, 0, 2)
    await activateTableBubbleMenu(findByRole)
    const headerToggle = await findByRole("switch", { name: "Header row" })
    expect(headerToggle).toBeChecked()
    expect(queryByText("Delete row")).toBeNull()

    // Act: pointer sequence including the mousedown the row cancels (Playwright
    // userEvent.click fails when the portaled menu is outside the viewport).
    act(() => {
      fireEvent.mouseDown(headerToggle)
      fireEvent.click(headerToggle)
    })

    // Assert
    await waitFor(() => {
      expect(headerToggle).not.toBeChecked()
    })
    expect(await findByText("Add row above")).toBeTruthy()
    expect(await findByText("Delete row")).toBeTruthy()
    expect(await findByText("Duplicate row")).toBeTruthy()
    expect(await findByText("Move down")).toBeTruthy()
  })

  it("withholds Add left, Delete and Move when selection includes header column", async () => {
    const { editor, findByText, findByRole, queryByText, queryByRole } =
      await renderHarness()

    // Arrange: leftmost column before header column is enabled
    selectCells(editor, 0, 6)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(
      await findByRole("switch", { name: "Header column" }),
    ).not.toBeChecked()
    expect(await findByText("Delete column")).toBeTruthy()
    expect(await findByText("Move right")).toBeTruthy()

    // Arrange: enable header column; same cell range stays selected, so the
    // menu (already open from above) refreshes in place without reactivating.
    act(() => {
      editor.chain().focus().toggleHeaderColumn().run()
    })

    // Assert
    expect(await findByRole("switch", { name: "Header column" })).toBeChecked()
    expect(queryByText("Add column left")).toBeNull()
    expect(queryByText("Delete column")).toBeNull()
    expect(queryByText("Duplicate column")).toBeNull()
    expect(queryByText("Move left")).toBeNull()
    expect(queryByText("Move right")).toBeNull()

    // Arrange: header column + next column
    selectCells(editor, 0, 7)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(queryByRole("switch", { name: "Header column" })).toBeNull()
    expect(queryByText("Delete column")).toBeNull()
    expect(queryByText("Duplicate column")).toBeNull()
    expect(queryByText("Move left")).toBeNull()
    expect(queryByText("Move right")).toBeNull()
  })

  it("shows Clear contents for a single cell, and Clear plus Split for a merged single cell", async () => {
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()

    selectCells(editor, 6, 6)
    await activateTableBubbleMenu(findByRole)

    expect(await findByText("Clear contents")).toBeTruthy()
    expect(queryByText("Split cell")).toBeNull()
    expect(queryByText("Merge cells")).toBeNull()

    selectCells(editor, 3, 4)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    selectCells(editor, 3, 3)

    // Act
    await activateTableBubbleMenu(findByRole)

    expect(await findByText("Clear contents")).toBeTruthy()
    expect(await findByText("Split cell")).toBeTruthy()
    expect(queryByText("Merge cells")).toBeNull()
  })

  it("shows Split cell for a fully merged row selected via the row handle", async () => {
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()

    // Arrange
    selectCells(editor, 3, 5)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    expect(rowCellCount(editor, 1)).toBe(1)

    selectRowAtCell(editor, 3)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(await findByText("Split cell")).toBeTruthy()
    expect(await findByText("Delete row")).toBeTruthy()
    expect(queryByText("Merge cells")).toBeNull()
  })

  it("splits a fully merged row back into separate cells from the row menu", async () => {
    const { editor, findByText, findByRole } = await renderHarness()

    // Arrange
    selectCells(editor, 3, 5)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    selectRowAtCell(editor, 3)
    await activateTableBubbleMenu(findByRole)
    const splitCell = await findByText("Split cell")

    // Act
    act(() => {
      splitCell.click()
    })

    // Assert
    await waitFor(() => {
      expect(rowCellCount(editor, 1)).toBe(3)
      expect(rowTextsAt(editor, 1)).toEqual([
        "Row 1, A",
        "Row 1, B",
        "Row 1, C",
      ])
    })
  })

  it("splits a fully merged column back into separate cells from the column menu", async () => {
    const { editor, findByText, findByRole } = await renderHarness()

    // Arrange
    selectCells(editor, 1, 7)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    selectColumnAtCell(editor, 1)
    await activateTableBubbleMenu(findByRole)
    const splitCell = await findByText("Split cell")

    // Act
    act(() => {
      splitCell.click()
    })

    // Assert
    await waitFor(() => {
      expect(rowTextsAt(editor, 0)).toEqual([
        "Column A",
        "Column B",
        "Column C",
      ])
      expect(rowTextsAt(editor, 1)).toEqual([
        "Row 1, A",
        "Row 1, B",
        "Row 1, C",
      ])
      expect(rowTextsAt(editor, 2)).toEqual([
        "Row 2, A",
        "Row 2, B",
        "Row 2, C",
      ])
      expect(columnCellTypesAt(editor, 1)).toEqual([
        "tableHeader",
        "tableCell",
        "tableCell",
      ])
    })
  })

  it("keeps stored column widths when splitting a fully merged row", async () => {
    const { editor, findByText, findByRole } = await renderHarness()

    // Arrange
    selectCells(editor, 3, 5)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    setMergedCellColwidth(editor, [100, 40, 80])
    selectRowAtCell(editor, 3)
    await activateTableBubbleMenu(findByRole)
    const splitCell = await findByText("Split cell")

    // Act
    act(() => {
      splitCell.click()
    })

    // Assert
    await waitFor(() => {
      expect(rowColwidthsAt(editor, 1)).toEqual([[100], [40], [80]])
    })
  })

  it("keeps the column width when splitting a fully merged column", async () => {
    const { editor, findByText, findByRole } = await renderHarness()

    // Arrange
    selectCells(editor, 1, 7)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    setMergedCellColwidth(editor, [50])
    selectColumnAtCell(editor, 1)
    await activateTableBubbleMenu(findByRole)
    const splitCell = await findByText("Split cell")

    // Act
    act(() => {
      splitCell.click()
    })

    // Assert
    await waitFor(() => {
      expect(rowColwidthsAt(editor, 0)[1]).toEqual([50])
      expect(rowColwidthsAt(editor, 1)[1]).toEqual([50])
      expect(rowColwidthsAt(editor, 2)[1]).toEqual([50])
    })
  })

  it("shows Split cell for a fully merged column selected via the column handle", async () => {
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()

    // Arrange
    selectCells(editor, 1, 7)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    selectColumnAtCell(editor, 1)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(await findByText("Split cell")).toBeTruthy()
    expect(await findByText("Delete column")).toBeTruthy()
    expect(queryByText("Merge cells")).toBeNull()
  })

  it("splits paragraphs down a partial vertical merge", async () => {
    const { editor, findByText, findByRole } = await renderHarness({
      type: "prose",
      content: [
        {
          type: "table",
          attrs: { caption: "Vertical" },
          content: [
            ["H1", "H2", "H3"],
            ["A1", "A2", "A3"],
            ["B1", "B2", "B3"],
            ["C1", "C2", "C3"],
          ].map((row, rowIndex) => ({
            type: "tableRow",
            content: row.map((text) => ({
              type: rowIndex === 0 ? "tableHeader" : "tableCell",
              content: [
                { type: "paragraph", content: [{ type: "text", text }] },
              ],
            })),
          })),
        },
      ],
    })

    // Arrange: body cells in column B, not the header
    selectCells(editor, 4, 10)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    selectCells(editor, 4, 4)
    await activateTableBubbleMenu(findByRole)
    const splitCell = await findByText("Split cell")

    // Act
    act(() => {
      splitCell.click()
    })

    // Assert
    await waitFor(() => {
      expect(rowTextsAt(editor, 0)).toEqual(["H1", "H2", "H3"])
      expect(rowTextsAt(editor, 1)).toEqual(["A1", "A2", "A3"])
      expect(rowTextsAt(editor, 2)).toEqual(["B1", "B2", "B3"])
      expect(rowTextsAt(editor, 3)).toEqual(["C1", "C2", "C3"])
    })
  })

  it("splits paragraphs across a partial horizontal merge and keeps the rest of the row", async () => {
    const { editor, findByText, findByRole } = await renderHarness({
      type: "prose",
      content: [
        {
          type: "table",
          attrs: { caption: "Horizontal" },
          content: [
            ["H1", "H2", "H3", "H4"],
            ["A", "B", "C", "D"],
          ].map((row, rowIndex) => ({
            type: "tableRow",
            content: row.map((text) => ({
              type: rowIndex === 0 ? "tableHeader" : "tableCell",
              content: [
                { type: "paragraph", content: [{ type: "text", text }] },
              ],
            })),
          })),
        },
      ],
    })

    // Arrange
    selectCells(editor, 4, 6)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    selectCells(editor, 4, 4)
    await activateTableBubbleMenu(findByRole)
    const splitCell = await findByText("Split cell")

    // Act
    act(() => {
      splitCell.click()
    })

    // Assert
    await waitFor(() => {
      expect(rowTextsAt(editor, 0)).toEqual(["H1", "H2", "H3", "H4"])
      expect(rowTextsAt(editor, 1)).toEqual(["A", "B", "C", "D"])
    })
  })

  it("keeps extra paragraphs in the last cell when a horizontal merge is split", async () => {
    const { editor, findByText, findByRole } = await renderHarness({
      type: "prose",
      content: [
        {
          type: "table",
          attrs: { caption: "Tail" },
          content: [
            {
              type: "tableRow",
              content: ["A", "B", "C", "D"].map((text) => ({
                type: "tableCell",
                content: [
                  { type: "paragraph", content: [{ type: "text", text }] },
                ],
              })),
            },
          ],
        },
      ],
    })

    // Arrange
    selectCells(editor, 0, 2)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    insertParagraphInCell(editor, 0, "Extra")
    selectCells(editor, 0, 0)
    await activateTableBubbleMenu(findByRole)
    const splitCell = await findByText("Split cell")

    // Act
    act(() => {
      splitCell.click()
    })

    // Assert
    await waitFor(() => {
      expect(rowTextsAt(editor, 0)).toEqual(["A", "B", "CExtra", "D"])
    })
  })

  it("keeps every paragraph in the top-left cell when a rectangular merge is split", async () => {
    const { editor, findByText, findByRole } = await renderHarness()

    // Arrange
    selectCells(editor, 3, 7)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    selectCells(editor, 3, 3)
    await activateTableBubbleMenu(findByRole)
    const splitCell = await findByText("Split cell")

    // Act
    act(() => {
      splitCell.click()
    })

    // Assert
    await waitFor(() => {
      expect(rowTextsAt(editor, 1)).toEqual([
        "Row 1, ARow 1, BRow 2, ARow 2, B",
        "",
        "Row 1, C",
      ])
      expect(rowTextsAt(editor, 2)).toEqual(["", "", "Row 2, C"])
    })
  })

  it("does not show Split cell for a full row that only partially merged", async () => {
    const { editor, findByRole, findByText, queryByText } =
      await renderHarness()

    // Arrange
    selectCells(editor, 3, 4)
    act(() => {
      editor.chain().focus().mergeCells().run()
    })
    selectRowAtCell(editor, 3)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(queryByText("Split cell")).toBeNull()
    expect(await findByText("Merge cells")).toBeTruthy()
  })

  it("shows Clear contents and Merge cells for an irregular multi-cell selection", async () => {
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()
    selectCells(editor, 3, 7) // irregular 2x2-ish block, not a full row/column

    // Act
    await activateTableBubbleMenu(findByRole)

    expect(await findByText("Clear contents")).toBeTruthy()
    expect(await findByText("Merge cells")).toBeTruthy()
    expect(queryByText("Delete row")).toBeNull()
    expect(queryByText("Delete column")).toBeNull()
  })

  it("clears every cell in a multi-cell block without removing cells", async () => {
    // Arrange
    const { editor, findByText, findByRole } = await renderHarness()

    // Act
    selectCells(editor, 3, 7)

    // Assert
    expect(rowTextsAt(editor, 1)).toEqual(["Row 1, A", "Row 1, B", "Row 1, C"])
    expect(rowTextsAt(editor, 2)).toEqual(["Row 2, A", "Row 2, B", "Row 2, C"])

    // Arrange
    await activateTableBubbleMenu(findByRole)

    const clearBlock = await findByText("Clear contents")

    // Act
    act(() => {
      clearBlock.click()
    })

    // Assert
    expect(tableRowCount(editor)).toBe(3)
    expect(tableColumnCount(editor)).toBe(3)
    expect(rowTextsAt(editor, 1)).toEqual(["", "", "Row 1, C"])
    expect(rowTextsAt(editor, 2)).toEqual(["", "", "Row 2, C"])
  })

  it("offers Reset column width in the menu after column widths are edited", async () => {
    // Arrange
    const { editor, findByText, findByRole } = await renderHarness({
      type: "prose",
      content: [
        {
          ...SEED_TABLE,
          attrs: { caption: "Test table", columnWidths: [120, 160, 200] },
        },
      ],
    })
    selectCells(editor, 0, 0)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(await findByText("Reset column width")).toBeTruthy()
  })

  it("shows Clear contents and Delete table for a whole-table selection", async () => {
    // Arrange
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()

    selectCells(editor, 0, 8)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(await findByText("Clear contents")).toBeTruthy()
    expect(await findByText("Delete table")).toBeTruthy()
    expect(queryByText("Merge cells")).toBeNull()
    expect(queryByText("Delete row")).toBeNull()
  })

  it("clears every cell in a whole-table selection without removing the table", async () => {
    // Arrange
    const { editor, findByText, findByRole } = await renderHarness()

    selectCells(editor, 0, 8)
    await activateTableBubbleMenu(findByRole)

    const clearTable = await findByText("Clear contents")

    // Act
    act(() => {
      clearTable.click()
    })

    // Assert
    expect(tableRowCount(editor)).toBe(3)
    expect(tableColumnCount(editor)).toBe(3)
    expect(firstRowTexts(editor)).toEqual(["", "", ""])
    expect(rowTextsAt(editor, 1)).toEqual(["", "", ""])
    expect(rowTextsAt(editor, 2)).toEqual(["", "", ""])
  })

  it("applies a background colour from the inline swatches and closes the menu", async () => {
    // Arrange
    const {
      editor,
      findByRole,
      findByText,
      queryByRole,
      queryByText,
      container,
    } = await renderHarness()
    selectCells(editor, 3, 7)
    await activateTableBubbleMenu(findByRole)

    // Act: label is plain text; swatches sit underneath and are immediately
    // available (no navigate-away submenu).
    expect(await findByText("Set background color")).toBeTruthy()
    expect(await findByText("Merge cells")).toBeTruthy()
    const blueSwatch = await findByRole("button", { name: "Blue" })
    act(() => {
      blueSwatch.click()
    })

    // Assert: colour applied; action panel closes (pencil trigger stays)
    await waitFor(() => {
      expect(
        container.querySelector(
          "td.selectedCell[data-background-color='blue']",
        ),
      ).not.toBeNull()
    })
    const trigger = await findByRole("button", { name: "Table actions" })
    expect(trigger).toHaveAttribute("aria-pressed", "false")
    expect(queryByRole("button", { name: "Blue" })).toBeNull()
    expect(queryByText("Set background color")).toBeNull()
  })

  it("shows Set background color for a full header row selection", async () => {
    // Arrange
    const { editor, findByText, findByRole } = await renderHarness()

    selectCells(editor, 0, 2)
    await activateTableBubbleMenu(findByRole)

    // Act
    await findByText("Add row below")

    // Assert
    expect(await findByText("Set background color")).toBeTruthy()
    expect(await findByRole("button", { name: "Blue" })).toBeTruthy()
  })

  it("shows Set background color for a mixed header and body selection", async () => {
    // Arrange
    const { editor, findByText, findByRole } = await renderHarness()

    selectCells(editor, 0, 6)
    await activateTableBubbleMenu(findByRole)

    // Act
    await findByText("Add column left")

    // Assert
    expect(await findByText("Set background color")).toBeTruthy()
    expect(await findByRole("button", { name: "Blue" })).toBeTruthy()
  })

  it("clears background colour when toggling header row off", async () => {
    // Arrange
    const { editor, findByRole, container } = await renderHarness({
      type: "prose",
      content: [createSeedTable("Coloured header row", "blue")],
    })

    selectCells(editor, 0, 0)

    // Act
    act(() => {
      editor.chain().focus().toggleHeaderRow().run()
    })

    // Assert
    expect(
      container.querySelector("td[data-background-color='blue']"),
    ).toBeNull()

    // Arrange / Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(
      container.querySelector("td.selectedCell[data-background-color='blue']"),
    ).toBeNull()
  })

  it("shows no menu content for a plain cursor outside any selection", async () => {
    // Arrange / Act
    const { queryByText, queryByRole } = await renderHarness()

    // Assert
    expect(queryByText("Delete table")).toBeNull()
    expect(queryByText("Merge cells")).toBeNull()
    expect(queryByText("Add row above")).toBeNull()
    expect(queryByRole("button", { name: "Table actions" })).toBeNull()
  })

  it.each([
    { activationKey: "{Enter}" as const, label: "Enter" },
    { activationKey: "{Space}" as const, label: "Space" },
  ])(
    "keeps the trigger mounted when tabbing to it and opens the menu with $label",
    async ({ activationKey }) => {
      // Arrange / Act / Assert
      const { editor, findByRole, findByText, queryByText } =
        await renderHarness()

      await expectKeyboardActivationOpensMenu({
        editor,
        findByRole,
        findByText,
        queryByText,
        activationKey,
      })
    },
  )

  it("deactivates when tabbing from the trigger through menu controls to outside", async () => {
    // Arrange
    const { editor, findByRole, findByText, queryByText, queryByRole } =
      await renderHarness()
    selectCells(editor, 3, 5)
    await activateTableBubbleMenu(findByRole)
    expect(await findByText("Delete row")).toBeTruthy()

    const trigger = await tabToTableActionsTrigger(editor, findByRole, {
      expectInactive: false,
    })
    expect(trigger).toHaveAttribute("aria-pressed", "true")

    const outside = document.createElement("button")
    outside.type = "button"
    outside.textContent = "outside"
    document.body.appendChild(outside)

    try {
      // Act
      for (
        let tabs = 0;
        tabs < 30 && document.activeElement !== outside;
        tabs += 1
      ) {
        await userEvent.tab()
      }

      // Assert
      expect(document.activeElement).toBe(outside)
      await waitFor(() => {
        expect(queryByRole("button", { name: "Table actions" })).toBeNull()
      })
      await waitFor(() => {
        expect(queryByText("Delete row")).toBeNull()
      })
    } finally {
      outside.remove()
    }
  })

  it("pins the pencil to the bottom-right cell of a full row with drag handles mounted", async () => {
    // Arrange
    const { editor, findByRole, container } = await renderWithDragHandles()

    // Act
    selectCells(editor, 3, 5)
    const trigger = await findByRole("button", { name: "Table actions" })
    const cells = container.querySelectorAll("td")
    const bottomRight = [...cells].find(
      (cell) => cell.textContent === "Row 1, C",
    )
    if (!bottomRight) throw new Error("bottom-right cell not found")

    // Assert
    const cellRect = bottomRight.getBoundingClientRect()
    const triggerRect = trigger.getBoundingClientRect()
    const triggerCentreX = triggerRect.left + triggerRect.width / 2
    const triggerCentreY = triggerRect.top + triggerRect.height / 2
    expect(Math.abs(triggerCentreX - cellRect.right)).toBeLessThan(8)
    expect(Math.abs(triggerCentreY - cellRect.bottom)).toBeLessThan(8)
  })

  it("withholds the pencil while a row is being drag-reordered, and restores it on drop", async () => {
    // Arrange: full-row selection, so the pencil is showing to begin with.
    const { editor, container, findByRole, queryByRole } =
      await renderWithDragHandles()
    selectCells(editor, 3, 5)
    expect(await findByRole("button", { name: "Table actions" })).toBeTruthy()

    // Row 1 is a body row, so it is draggable; waiting for its handle also
    // waits for the geometry the drag reads its boundaries from.
    const handle = await waitFor(() => {
      const el = container.querySelector<HTMLElement>(
        '[data-table-drag-handle="row"][data-index="1"]',
      )
      if (!el) throw new Error("row handle 1 not found")
      return el
    })
    const rect = handle.getBoundingClientRect()
    const start = {
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    }

    // Act: press, then travel far enough to clear the drag threshold.
    act(() => {
      fireEvent.mouseDown(handle, start)
      fireEvent.mouseMove(document, {
        clientX: start.clientX,
        clientY: start.clientY + 40,
      })
    })

    // Assert: the menu stays out of the way for the whole drag.
    await waitFor(() => {
      expect(queryByRole("button", { name: "Table actions" })).toBeNull()
    })

    // Act: drop.
    act(() => {
      fireEvent.mouseUp(document, {
        clientX: start.clientX,
        clientY: start.clientY + 40,
      })
    })

    // Assert: the drop re-selects a whole row, so the pencil comes back.
    expect(await findByRole("button", { name: "Table actions" })).toBeTruthy()
  })

  it("shows the pencil trigger without the action menu until it is activated", async () => {
    // Arrange
    const { editor, findByRole, findByText, queryByText } =
      await renderHarness()
    selectCells(editor, 3, 5)
    const trigger = await findByRole("button", { name: "Table actions" })
    expect(trigger).toHaveAttribute("aria-pressed", "false")
    expect(queryByText("Delete row")).toBeNull()

    // Act: open menu
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(trigger).toHaveAttribute("aria-pressed", "true")
    expect(await findByText("Delete row")).toBeTruthy()

    // Act: close menu
    await activateTableBubbleMenu(findByRole)

    // Assert
    expect(trigger).toHaveAttribute("aria-pressed", "false")
    expect(queryByText("Delete row")).toBeNull()
  })

  it("clears a single selected cell without removing the cell", async () => {
    // Arrange
    const { editor, findByText, findByRole } = await renderHarness()

    // Act
    selectCells(editor, 6, 6)

    // Assert
    expect(rowTextsAt(editor, 2)).toEqual(["Row 2, A", "Row 2, B", "Row 2, C"])

    // Arrange
    await activateTableBubbleMenu(findByRole)
    const clearCell = await findByText("Clear contents")

    // Act
    act(() => {
      clearCell.click()
    })

    // Assert
    expect(tableRowCount(editor)).toBe(3)
    expect(rowTextsAt(editor, 2)).toEqual(["", "Row 2, B", "Row 2, C"])
  })

  it("clears a merged cell without splitting it", async () => {
    // Arrange
    const { editor } = await renderHarness()

    selectCells(editor, 3, 4)

    // Act
    act(() => {
      editor.chain().focus().mergeCells().run()
    })

    // Assert
    expect(rowCellCount(editor, 1)).toBe(2)

    // Arrange / Act
    const mergedCell = editor.state.doc.nodeAt(nthCellPos(editor, 3))

    // Assert
    expect(mergedCell?.attrs.colspan).toBe(2)

    // Arrange
    selectCells(editor, 3, 3)

    // Act
    act(() => {
      clearSelectedCells(editor)
    })

    // Assert
    expect(rowCellCount(editor, 1)).toBe(2)
    expect(rowTextsAt(editor, 1)).toEqual(["", "Row 1, C"])

    // Arrange / Act
    const clearedMergedCell = editor.state.doc.nodeAt(nthCellPos(editor, 3))

    // Assert
    expect(clearedMergedCell?.attrs.colspan).toBe(2)
    expect(clearedMergedCell?.attrs.rowspan).toBe(1)
  })

  it("keeps the cell selection after clearing", async () => {
    // Arrange
    const { editor } = await renderHarness()

    // Act
    selectCells(editor, 3, 5)

    // Assert
    expect(cellSelectionIndices(editor)).toEqual({ start: 3, end: 5 })

    // Arrange / Act
    act(() => {
      clearSelectedCells(editor)
    })

    // Assert
    expect(cellSelectionIndices(editor)).toEqual({ start: 3, end: 5 })
    expect(rowTextsAt(editor, 1)).toEqual(["", "", ""])
  })

  it("clears header column content while preserving header column cells", async () => {
    // Arrange
    const { editor } = await renderHarness()

    act(() => {
      editor.chain().focus().toggleHeaderColumn().run()
    })

    // Act
    selectCells(editor, 0, 6)

    // Assert
    expect(columnCellTypesAt(editor, 0)).toEqual([
      "tableHeader",
      "tableHeader",
      "tableHeader",
    ])

    // Arrange / Act
    act(() => {
      clearSelectedCells(editor)
    })

    // Assert
    expect(tableColumnCount(editor)).toBe(3)
    expect(firstRowTexts(editor)).toEqual(["", "Column B", "Column C"])
    expect(rowTextsAt(editor, 1)).toEqual(["", "Row 1, B", "Row 1, C"])
    expect(columnCellTypesAt(editor, 0)).toEqual([
      "tableHeader",
      "tableHeader",
      "tableHeader",
    ])
  })

  it("replaces multi-paragraph cell content with a single empty paragraph", async () => {
    // Arrange
    const { editor } = await renderHarness()

    selectCells(editor, 6, 6)

    // Act
    insertParagraphInCell(editor, 6, "Second paragraph")

    // Assert
    expect(cellBlockCountAt(editor, 6)).toBe(2)
    expect(rowTextsAt(editor, 2)[0]).toContain("Row 2, A")
    expect(rowTextsAt(editor, 2)[0]).toContain("Second paragraph")

    // Arrange
    selectCells(editor, 6, 6)

    // Act
    act(() => {
      clearSelectedCells(editor)
    })

    // Assert
    expect(cellBlockCountAt(editor, 6)).toBe(1)
    expect(rowTextsAt(editor, 2)).toEqual(["", "Row 2, B", "Row 2, C"])
  })

  it("hides when focus moves outside the editor (e.g. Table Settings modal)", async () => {
    // Arrange
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()
    selectCells(editor, 3, 5)
    await activateTableBubbleMenu(findByRole)
    expect(await findByText("Delete row")).toBeTruthy()

    // Act
    act(() => {
      const outside = document.createElement("button")
      outside.type = "button"
      outside.textContent = "outside"
      document.body.appendChild(outside)
      editor.view.dom.dispatchEvent(
        new FocusEvent("blur", { bubbles: true, relatedTarget: outside }),
      )
      outside.focus()
    })

    // Assert
    await waitFor(() => {
      expect(queryByText("Delete row")).toBeNull()
    })
  })

  it("stays hidden while a cell drag-select is in progress, then shows after it commits", async () => {
    const { editor, findByText, findByRole, queryByText } =
      await renderHarness()

    // Arrange
    selectCells(editor, 3, 5)
    await activateTableBubbleMenu(findByRole)
    expect(await findByText("Delete row")).toBeTruthy()

    // Act: start cell drag
    act(() => {
      editor.view.dispatch(
        editor.state.tr.setMeta(tableEditingKey, nthCellPos(editor, 3)),
      )
    })

    // Assert: menu hidden during drag
    await waitFor(() => {
      expect(queryByText("Delete row")).toBeNull()
    })
    selectCells(editor, 3, 7)
    expect(queryByText("Delete row")).toBeNull()
    expect(queryByText("Merge cells")).toBeNull()

    // Act: end cell drag
    act(() => {
      editor.view.dispatch(editor.state.tr.setMeta(tableEditingKey, -1))
    })
    await activateTableBubbleMenu(findByRole)

    // Assert: menu reflects new selection
    expect(await findByText("Merge cells")).toBeTruthy()
  })

  it("starts deactivated after remounting with the same editor", async () => {
    // Arrange
    const { editor, findByRole, findByText, queryByText, setShowMenu } =
      await renderHarness()
    selectCells(editor, 3, 5)
    await activateTableBubbleMenu(findByRole)
    expect(await findByText("Delete row")).toBeTruthy()

    // Act
    act(() => {
      setShowMenu(false)
    })
    act(() => {
      setShowMenu(true)
    })

    // Assert
    const trigger = await findByRole("button", { name: "Table actions" })
    expect(trigger).toHaveAttribute("aria-pressed", "false")
    expect(queryByText("Delete row")).toBeNull()
  })

  it("opens the actions list on the measured box instead of the closed-menu coordinates", async () => {
    // Arrange
    const { editor, findByRole } = await renderHarness()
    selectCells(editor, 4, 4)
    const trigger = await findByRole("button", { name: "Table actions" })
    await waitFor(() => {
      expect(getComputedStyle(trigger).visibility).toBe("visible")
    })

    const menuRoot = trigger.parentElement
    if (!(menuRoot instanceof HTMLElement)) throw new Error("menu root missing")

    const visibleFrames: { top: number; left: number }[] = []
    const observer = new MutationObserver(() => {
      const actionsEl = menuRoot.querySelector(
        "[data-table-bubble-menu-actions]",
      )
      if (!(actionsEl instanceof HTMLElement)) return
      if (getComputedStyle(actionsEl).visibility !== "visible") return
      const rect = actionsEl.getBoundingClientRect()
      visibleFrames.push({ top: rect.top, left: rect.left })
    })
    observer.observe(menuRoot, {
      attributes: true,
      childList: true,
      subtree: true,
    })

    // Act
    await act(async () => {
      trigger.click()
      // computePosition applies the open-menu coordinates in a microtask.
      await Promise.resolve()
    })
    observer.disconnect()

    // Assert: every painted-visible frame is already the settled open position.
    expect(trigger).toHaveAttribute("aria-pressed", "true")
    const actionsEl = menuRoot.querySelector("[data-table-bubble-menu-actions]")
    if (!(actionsEl instanceof HTMLElement)) throw new Error("actions missing")
    const settled = actionsEl.getBoundingClientRect()
    expect(visibleFrames.length).toBeGreaterThan(0)
    for (const frame of visibleFrames) {
      expect(Math.abs(frame.top - settled.top)).toBeLessThan(1)
      expect(Math.abs(frame.left - settled.left)).toBeLessThan(1)
    }
  })

  it("repositions the menu when the editor's own scroll container scrolls (not just window)", async () => {
    // Arrange
    let editor: Editor | undefined

    const ScrollingHarness = () => {
      const e = useTextEditor({ data: SEED_CONTENT, handleChange: () => null })
      useEffect(() => {
        if (e) editor = e
      }, [e])
      return (
        <div
          data-testid="scroll-parent"
          style={{ height: "360px", overflowY: "auto" }}
        >
          {e && <TableBubbleMenu editor={e} />}
          {e && <EditorContent editor={e} />}
          <div style={{ height: "800px" }} />
        </div>
      )
    }

    const { findByRole, findByText, container } = render(
      <ThemeProvider theme={theme}>
        <ScrollingHarness />
      </ThemeProvider>,
    )
    await waitFor(() => {
      if (!editor) throw new Error("editor not ready")
    })
    const readyEditor = editor!

    selectCells(readyEditor, 3, 5)
    await activateTableBubbleMenu(findByRole)
    await findByText("Delete row")

    const menuEl = document.querySelector<HTMLElement>(
      "[data-table-bubble-menu]",
    )
    expect(menuEl).not.toBeNull()

    await waitFor(() => {
      expect(menuEl?.getBoundingClientRect().top).toBeGreaterThan(0)
    })
    const initialTop = menuEl?.getBoundingClientRect().top

    const scrollParent = container.querySelector(
      '[data-testid="scroll-parent"]',
    )!

    // Act: scroll while the selection corner is still inside the editor.
    act(() => {
      scrollParent.scrollTop = 40
      scrollParent.dispatchEvent(new Event("scroll"))
    })

    // Assert
    await waitFor(() => {
      expect(getComputedStyle(menuEl!).visibility).toBe("visible")
      expect(menuEl?.getBoundingClientRect().top).not.toBe(initialTop)
    })
  })

  it("hides the pencil when the selection corner leaves the editor viewport", async () => {
    // Arrange: the table starts inside a scrollable editor, with room to
    // scroll the highlighted cells out of that viewport.
    let editor: Editor | undefined

    const ScrollingHarness = () => {
      const e = useTextEditor({ data: SEED_CONTENT, handleChange: () => null })
      useEffect(() => {
        if (e) editor = e
      }, [e])
      return (
        <div
          data-testid="scroll-parent"
          style={{ height: "360px", overflowY: "auto" }}
        >
          {e && <TableBubbleMenu editor={e} />}
          {e && <EditorContent editor={e} />}
          <div style={{ height: "800px" }} />
        </div>
      )
    }

    const { findByRole, container } = render(
      <ThemeProvider theme={theme}>
        <ScrollingHarness />
      </ThemeProvider>,
    )
    await waitFor(() => {
      if (!editor) throw new Error("editor not ready")
    })
    const readyEditor = editor!

    selectCells(readyEditor, 3, 5)
    const trigger = await findByRole("button", { name: "Table actions" })
    const scrollParent = container.querySelector(
      '[data-testid="scroll-parent"]',
    )!
    const cell = readyEditor.view.nodeDOM(nthCellPos(readyEditor, 5))
    if (!(cell instanceof HTMLElement)) throw new Error("cell missing")

    // Act: scroll until the selection's bottom-right corner is above the editor.
    act(() => {
      const cellRect = cell.getBoundingClientRect()
      const parentRect = scrollParent.getBoundingClientRect()
      scrollParent.scrollTop += cellRect.bottom - parentRect.top + 8
      scrollParent.dispatchEvent(new Event("scroll"))
    })

    // Assert
    await waitFor(() => {
      const cellRect = cell.getBoundingClientRect()
      const parentRect = scrollParent.getBoundingClientRect()
      expect(cellRect.bottom).toBeLessThan(parentRect.top)
      expect(getComputedStyle(trigger).visibility).toBe("hidden")
    })
  })

  it("keeps the pencil on the bottom-right corner of the highlighted cells", async () => {
    // Arrange
    const { editor, findByRole } = await renderHarness()
    selectCells(editor, 3, 8)

    // Act
    await activateTableBubbleMenu(findByRole)

    // Assert
    const triggerEl = document.querySelector("[data-table-bubble-menu-trigger]")
    const actionsEl = document.querySelector("[data-table-bubble-menu-actions]")
    const cell = editor.view.nodeDOM(nthCellPos(editor, 8))
    if (!(triggerEl instanceof HTMLElement)) throw new Error("trigger missing")
    if (!(actionsEl instanceof HTMLElement)) throw new Error("actions missing")
    if (!(cell instanceof HTMLElement)) throw new Error("cell missing")

    await waitFor(() => {
      const triggerRect = triggerEl.getBoundingClientRect()
      const actionsRect = actionsEl.getBoundingClientRect()
      const cellRect = cell.getBoundingClientRect()
      const triggerCenterX = triggerRect.left + triggerRect.width / 2
      const triggerCenterY = triggerRect.top + triggerRect.height / 2
      expect(Math.abs(triggerCenterX - cellRect.right)).toBeLessThan(1)
      expect(Math.abs(triggerCenterY - cellRect.bottom)).toBeLessThan(1)
      expect(actionsRect.left).toBeGreaterThanOrEqual(triggerRect.right - 1)
    })
  })

  it("keeps the open menu inside the viewport when the cell is at the top-left", async () => {
    // Arrange: a narrow table pinned to the viewport corner, so the list
    // would otherwise run off the top and the left.
    let editor: Editor | undefined

    const PinnedHarness = () => {
      const e = useTextEditor({ data: SEED_CONTENT, handleChange: () => null })
      useEffect(() => {
        if (e) editor = e
      }, [e])
      return (
        <div style={{ position: "fixed", top: 0, left: 0, width: 120 }}>
          {e && <TableBubbleMenu editor={e} />}
          {e && <EditorContent editor={e} />}
        </div>
      )
    }

    const { findByRole, findByText } = render(
      <ThemeProvider theme={theme}>
        <PinnedHarness />
      </ThemeProvider>,
    )
    await waitFor(() => {
      if (!editor) throw new Error("editor not ready")
    })
    const readyEditor = editor!

    selectCells(readyEditor, 0, 0)

    // Act
    await activateTableBubbleMenu(findByRole)
    await findByText("Clear contents")

    // Assert
    const actionsEl = document.querySelector("[data-table-bubble-menu-actions]")
    const triggerEl = document.querySelector("[data-table-bubble-menu-trigger]")
    if (!(actionsEl instanceof HTMLElement)) throw new Error("actions missing")
    if (!(triggerEl instanceof HTMLElement)) throw new Error("trigger missing")

    await waitFor(() => {
      const actionsRect = actionsEl.getBoundingClientRect()
      expect(actionsRect.top).toBeGreaterThanOrEqual(0)
      expect(actionsRect.left).toBeGreaterThanOrEqual(0)
      expect(actionsRect.right).toBeLessThanOrEqual(window.innerWidth)
      expect(actionsRect.bottom).toBeLessThanOrEqual(window.innerHeight)

      const cell = readyEditor.view.nodeDOM(nthCellPos(readyEditor, 0))
      if (!(cell instanceof HTMLElement)) throw new Error("cell missing")
      const cellRect = cell.getBoundingClientRect()
      const triggerRect = triggerEl.getBoundingClientRect()
      const triggerCenterX = triggerRect.left + triggerRect.width / 2
      const triggerCenterY = triggerRect.top + triggerRect.height / 2

      // The list may slide to stay on screen. The pencil stays on the corner.
      expect(Math.abs(triggerCenterX - cellRect.right)).toBeLessThan(1)
      expect(Math.abs(triggerCenterY - cellRect.bottom)).toBeLessThan(1)

      const actionsAbove = actionsRect.bottom <= triggerRect.top + 1
      const actionsBelow = actionsRect.top >= triggerRect.bottom - 1
      expect(actionsAbove || actionsBelow).toBe(true)
      expect(actionsRect.left).toBeGreaterThanOrEqual(triggerRect.right - 1)
    })
  })

  it("keeps one trigger and deactivates when selection moves to another table", async () => {
    // Arrange
    const { editor, findByRole, findByText, findAllByRole, queryByText } =
      await renderHarness(TWO_TABLES_CONTENT)
    selectCells(editor, 3, 5)
    await activateTableBubbleMenu(findByRole)
    expect(await findByText("Delete row")).toBeTruthy()

    // Act
    selectCells(editor, 12, 14)

    // Assert
    const triggers = await findAllByRole("button", { name: "Table actions" })
    expect(triggers).toHaveLength(1)
    expect(triggers[0]).toHaveAttribute("aria-pressed", "false")
    expect(queryByText("Delete row")).toBeNull()
  })
})
