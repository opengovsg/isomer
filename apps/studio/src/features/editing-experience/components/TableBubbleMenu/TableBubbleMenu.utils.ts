import type { Node } from "@tiptap/pm/model"
import type { EditorState, Transaction } from "@tiptap/pm/state"
import type { EditorView } from "@tiptap/pm/view"
import type { Editor } from "@tiptap/react"
import {
  CellSelection,
  mergeCells,
  selectedRect,
  TableMap,
} from "@tiptap/pm/tables"
import {
  hasHeaderColumn,
  hasHeaderRow,
  type MappedTable,
} from "~/features/editing-experience/utils/tableHeaderAxis"

import type {
  SelectionKind,
  TableMoveAxis,
  TableMovePlan,
} from "./TableBubbleMenu.types"

// selectedRect() fields needed for header overlap checks (no live EditorView).
export interface TableHeaderOverlapRect extends MappedTable {
  top: number
  left: number
}

interface TableSelectionFacts {
  spansEntireTableWidth: boolean
  spansEntireTableHeight: boolean
  allCellsAreHeaders: boolean
  isTopRow: boolean
  isLeftmostColumn: boolean
  selectsSingleCellNode: boolean
  selectedCellIsMerged: boolean
}

type MovedBlockTableMap = Pick<TableMap, "width" | "height" | "positionAt">

// Withhold delete/move when the selection overlaps a header axis so users unset the header first.
export const selectionIncludesHeaderRow = (
  rect: TableHeaderOverlapRect,
): boolean => rect.top === 0 && hasHeaderRow(rect)

export const selectionIncludesHeaderColumn = (
  rect: TableHeaderOverlapRect,
): boolean => rect.left === 0 && hasHeaderColumn(rect)

export const selectionIsTopRow = (rect: {
  top: number
  bottom: number
}): boolean => rect.top === 0 && rect.bottom === 1

export const selectionIsLeftmostColumn = (rect: {
  left: number
  right: number
}): boolean => rect.left === 0 && rect.right === 1

interface MergeSelectionRect {
  top: number
  bottom: number
  left: number
  right: number
  map: TableMap
  table: Node
}

// Merging two or more whole rows or columns stays blocked (#3480) as a product
// choice; rows a merge empties are removed by removeRowsEmptiedByMerge.
export const canMergeCellSelection = (rect: MergeSelectionRect): boolean => {
  const coversMultipleWholeRows =
    rect.left === 0 &&
    rect.right === rect.map.width &&
    rect.bottom - rect.top > 1
  const coversMultipleWholeColumns =
    rect.top === 0 &&
    rect.bottom === rect.map.height &&
    rect.bottom - rect.top > 1 &&
    rect.right - rect.left > 1
  return !(coversMultipleWholeRows || coversMultipleWholeColumns)
}

// Merging can absorb every cell of a row, e.g. a row beside a taller merged
// cell. Saved tables need at least one cell per row, so drop those rows and
// shrink the cells that ran through them. Not prosemirror-tables' removeRow:
// it skips columns after a cell wider than one column, leaving a cell too tall,
// and fixTables then adds a column.
export const removeRowsEmptiedByMerge = (
  tr: Transaction,
  tablePos: number,
  { top, bottom }: { top: number; bottom: number },
) => {
  for (let row = bottom - 1; row > top; row--) {
    const table = tr.doc.nodeAt(tablePos)
    if (!table || table.child(row).childCount > 0) continue
    const map = TableMap.get(table)
    const tableStart = tablePos + 1

    // Every cell in an empty row starts above it, so these positions come
    // before the row and stay valid after setNodeMarkup.
    const crossingCells = new Set(
      map.map.slice(row * map.width, (row + 1) * map.width),
    )
    for (const cellPos of crossingCells) {
      const cell = table.nodeAt(cellPos)
      if (!cell) continue
      tr.setNodeMarkup(tableStart + cellPos, null, {
        ...cell.attrs,
        rowspan: (cell.attrs.rowspan as number) - 1,
      })
    }

    let rowPos = tableStart
    for (let r = 0; r < row; r++) rowPos += table.child(r).nodeSize
    tr.delete(rowPos, rowPos + table.child(row).nodeSize)
  }
}

export const getTableSelectionKind = ({
  spansEntireTableWidth,
  spansEntireTableHeight,
  allCellsAreHeaders,
  isTopRow,
  isLeftmostColumn,
  selectsSingleCellNode,
  selectedCellIsMerged,
}: TableSelectionFacts): Exclude<SelectionKind, "none"> => {
  if (spansEntireTableWidth && spansEntireTableHeight) return "table"
  if (spansEntireTableWidth) {
    return allCellsAreHeaders && isTopRow ? "header-row" : "row"
  }
  if (spansEntireTableHeight) {
    return allCellsAreHeaders && isLeftmostColumn ? "header-column" : "column"
  }
  if (selectsSingleCellNode) {
    return selectedCellIsMerged ? "merged-cell" : "single-cell"
  }
  return "multi-cell"
}

export const getRowMovePlan = (
  {
    top,
    bottom,
    tableHeight,
  }: {
    top: number
    bottom: number
    tableHeight: number
  },
  direction: "up" | "down",
): TableMovePlan | null => {
  const span = bottom - top

  if (direction === "up") {
    if (top === 0) return null
    return {
      from: top - 1,
      to: bottom - 1,
      newStart: top - 1,
      span,
    }
  }

  if (bottom >= tableHeight) return null
  return {
    from: bottom,
    to: top,
    newStart: top + 1,
    span,
  }
}

export const getColumnMovePlan = (
  {
    left,
    right,
    tableWidth,
  }: {
    left: number
    right: number
    tableWidth: number
  },
  direction: "left" | "right",
): TableMovePlan | null => {
  const span = right - left

  if (direction === "left") {
    if (left === 0) return null
    return {
      from: left - 1,
      to: right - 1,
      newStart: left - 1,
      span,
    }
  }

  if (right >= tableWidth) return null
  return {
    from: right,
    to: left,
    newStart: left + 1,
    span,
  }
}

export const getMovedBlockCellCorners = (
  map: MovedBlockTableMap,
  table: Node,
  plan: TableMovePlan,
  axis: TableMoveAxis,
) => {
  const newEnd = plan.newStart + plan.span
  if (axis === "row") {
    return {
      anchor: map.positionAt(plan.newStart, 0, table),
      head: map.positionAt(newEnd - 1, map.width - 1, table),
    }
  }
  return {
    anchor: map.positionAt(map.height - 1, plan.newStart, table),
    head: map.positionAt(0, newEnd - 1, table),
  }
}

export const restoreMovedBlockSelection = (
  view: EditorView,
  tr: Transaction,
  tablePos: number,
  plan: TableMovePlan,
  axis: TableMoveAxis,
) => {
  const table = tr.doc.nodeAt(tablePos)
  if (!table) {
    view.dispatch(tr)
    return
  }
  const map = TableMap.get(table)
  const tableStart = tablePos + 1
  const { anchor, head } = getMovedBlockCellCorners(map, table, plan, axis)
  tr.setSelection(
    CellSelection.create(tr.doc, tableStart + anchor, tableStart + head),
  )
  view.dispatch(tr)
}

const isSingleCellSelection = (selection: CellSelection): boolean =>
  selection.$anchorCell.pos === selection.$headCell.pos

const isMergedCell = (rect: ReturnType<typeof selectedRect>): boolean => {
  const cellStart = rect.map.map[rect.top * rect.map.width + rect.left]
  if (cellStart === undefined) return false
  const node = rect.table.nodeAt(cellStart)
  if (!node) return false
  return (
    (node.attrs.colspan as number) > 1 || (node.attrs.rowspan as number) > 1
  )
}

export type TableSelectionRect = ReturnType<typeof selectedRect>

/** Full-width row selection that is a single cell merged across the row. */
export const selectionIsFullyMergedRow = (
  rect: TableSelectionRect,
): boolean => {
  if (rect.map.width <= 1) return false
  if (rect.left !== 0 || rect.right !== rect.map.width) return false
  if (rect.bottom - rect.top !== 1) return false

  const cellStart = rect.map.map[rect.top * rect.map.width + rect.left]
  if (cellStart === undefined) return false
  const node = rect.table.nodeAt(cellStart)
  if (!node) return false

  return (node.attrs.colspan as number) === rect.map.width
}

/** Full-height column selection that is a single cell merged down the column. */
export const selectionIsFullyMergedColumn = (
  rect: TableSelectionRect,
): boolean => {
  if (rect.map.height <= 1) return false
  if (rect.top !== 0 || rect.bottom !== rect.map.height) return false
  if (rect.right - rect.left !== 1) return false

  const cellStart = rect.map.map[rect.top * rect.map.width + rect.left]
  if (cellStart === undefined) return false
  const node = rect.table.nodeAt(cellStart)
  if (!node) return false

  return (node.attrs.rowspan as number) === rect.map.height
}

// A merged cell keeps the type of its top-left cell, and header cells only hold
// paragraphs. The library doesn't check, so merging a list into a header breaks
// the table.
const mergedCellAcceptsContent = ({
  map,
  table,
  ...rect
}: MergeSelectionRect): boolean => {
  const [target, ...others] = map
    .cellsInRect(rect)
    .map((cellPos) => table.nodeAt(cellPos))
  if (!target) return false
  return others.every((cell) => !cell || target.type.validContent(cell.content))
}

// Menu and mergeCells both call these. A merged cell that fills a row, column,
// or table is still one cell, so the axis menu must use the same checks.
export const canMergeCells = (state: EditorState): boolean => {
  const { selection } = state
  if (!(selection instanceof CellSelection)) return false
  if (isSingleCellSelection(selection)) return false
  // The library refuses a selection whose edge cuts through a merged cell; a
  // dry run (no dispatch) keeps the menu from offering a merge that won't run.
  const rect = selectedRect(state)
  return (
    canMergeCellSelection(rect) &&
    mergeCells(state) &&
    mergedCellAcceptsContent(rect)
  )
}

export const canSplitCell = (state: EditorState): boolean => {
  const { selection } = state
  if (!(selection instanceof CellSelection)) return false
  if (!isSingleCellSelection(selection)) return false
  return isMergedCell(selectedRect(state))
}

export const detectTableSelectionKind = (editor: Editor): SelectionKind => {
  const { selection } = editor.state
  if (!(selection instanceof CellSelection)) return "none"

  const rect = selectedRect(editor.state)

  let allHeader = true
  selection.forEachCell((node) => {
    if (node.type.name !== "tableHeader") {
      allHeader = false
    }
  })

  const selectsSingleCellNode = isSingleCellSelection(selection)
  return getTableSelectionKind({
    spansEntireTableWidth: rect.left === 0 && rect.right === rect.map.width,
    spansEntireTableHeight: rect.top === 0 && rect.bottom === rect.map.height,
    allCellsAreHeaders: allHeader,
    isTopRow: selectionIsTopRow(rect),
    isLeftmostColumn: selectionIsLeftmostColumn(rect),
    selectsSingleCellNode,
    selectedCellIsMerged: selectsSingleCellNode && isMergedCell(rect),
  })
}

// Hide the menu while a Chakra modal is open, except the expanded-table
// editor itself — that dialog is where the menu is supposed to stay usable.
const BLOCKING_DIALOG =
  '[role="dialog"][aria-modal="true"]:not([data-expanded-table-editor])'

export const isEditorModalOpen = () =>
  document.querySelector(BLOCKING_DIALOG) != null

export const subscribeEditorModal = (listener: () => void) => {
  let open = isEditorModalOpen()
  const observer = new MutationObserver(() => {
    const next = isEditorModalOpen()
    if (next === open) return
    open = next
    listener()
  })
  observer.observe(document.body, { childList: true, subtree: true })
  return () => observer.disconnect()
}
