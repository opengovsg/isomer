/**
 * Row/column axis helpers that need the document: slot cells, selection, reorder.
 *
 * Prosemirror-tables adapter. Only file here that knows TableMap addresses
 * rows and columns differently.
 */

import type { Node as ProseMirrorNode, ResolvedPos } from "@tiptap/pm/model"
import type { Command } from "@tiptap/pm/state"
import type {
  TableMap} from "@tiptap/pm/tables";
import {
  CellSelection,
  moveTableColumn,
  moveTableRow
} from "@tiptap/pm/tables"

import type { Axis } from "./axisView"

export interface AxisTableOps {
  /** Drop floor for reordering. Header axes swap at index 0 instead of locking. */
  lockMinIndex: (table: ProseMirrorNode) => number
  /** Offset of the first cell in slot `index`, relative to the table start. */
  cellOffsetAt: (map: TableMap, table: ProseMirrorNode, index: number) => number
  /** Offset of the first cell in the last slot, used by the add pills. */
  lastCellOffset: (map: TableMap, table: ProseMirrorNode) => number
  cellSelection: ($cell: ResolvedPos) => CellSelection
  move: (options: { from: number; to: number; pos: number }) => Command
}

export const AXIS_TABLE_OPS: Record<Axis, AxisTableOps> = {
  row: {
    lockMinIndex: () => 0,
    cellOffsetAt: (map, table, index) => map.positionAt(index, 0, table),
    lastCellOffset: (map, table) => map.positionAt(map.height - 1, 0, table),
    cellSelection: ($cell) => CellSelection.rowSelection($cell),
    move: moveTableRow,
  },
  column: {
    lockMinIndex: () => 0,
    cellOffsetAt: (map, table, index) => map.positionAt(0, index, table),
    lastCellOffset: (map, table) => map.positionAt(0, map.width - 1, table),
    cellSelection: ($cell) => CellSelection.colSelection($cell),
    move: moveTableColumn,
  },
}

/** Resolves the table at `tablePos`, or null when the position moved on. */
export const getTableAt = (
  doc: ProseMirrorNode,
  tablePos: number,
): ProseMirrorNode | null => {
  const table = doc.nodeAt(tablePos)
  return table && table.type.name === "table" ? table : null
}

export const getAxisLockMinIndex = (
  doc: ProseMirrorNode,
  tablePos: number,
  axis: Axis,
): number => {
  const table = getTableAt(doc, tablePos)
  return table ? AXIS_TABLE_OPS[axis].lockMinIndex(table) : 0
}
