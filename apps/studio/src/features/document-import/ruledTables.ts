export interface Box {
  x: number
  right: number
  top: number
  bottom: number
}
export interface RuledCell extends Box {
  row: number
  column: number
  rowspan: number
  colspan: number
}
export interface RuledTable extends Box {
  rowCount: number
  cells: RuledCell[]
}

export const MAX_BORDER_WIDTH_PT = 3
const MIN_BORDER_LENGTH_PT = 6
const TOLERANCE_PT = 3

const isTouching = (a: Box, b: Box) =>
  a.x <= b.right + TOLERANCE_PT &&
  b.x <= a.right + TOLERANCE_PT &&
  a.top <= b.bottom + TOLERANCE_PT &&
  b.top <= a.bottom + TOLERANCE_PT

const uniqueEdges = (values: number[]) =>
  values
    .toSorted((a, b) => a - b)
    .filter((value, index, all) => {
      const previous = all[index - 1]
      return previous === undefined || value - previous > TOLERANCE_PT
    })

const isHorizontal = (box: Box) => box.right - box.x >= box.bottom - box.top
const middle = (a: number, b: number) => (a + b) / 2

const toBorders = (box: Box): Box[] => {
  const { x, right, top, bottom } = box
  const isThin =
    Math.min(right - x, bottom - top) <= MAX_BORDER_WIDTH_PT &&
    Math.max(right - x, bottom - top) >= MIN_BORDER_LENGTH_PT
  if (isThin) return [box]
  if (Math.min(right - x, bottom - top) < MIN_BORDER_LENGTH_PT) return []
  return [
    { x, right, top, bottom: top },
    { x, right, top: bottom, bottom },
    { x, right: x, top, bottom },
    { x: right, right, top, bottom },
  ]
}

export const findRuledTables = (boxes: Box[]): RuledTable[] => {
  const groups: Box[][] = []
  for (const border of boxes.flatMap(toBorders)) {
    const touching = groups.filter((group) =>
      group.some((other) => isTouching(border, other)),
    )
    const merged = [border, ...touching.flat()]
    for (const group of touching) groups.splice(groups.indexOf(group), 1)
    groups.push(merged)
  }
  return groups.flatMap((group) => toTable(group) ?? [])
}

const toTable = (borders: Box[]): RuledTable | undefined => {
  const horizontal = borders.filter(isHorizontal)
  const vertical = borders.filter((border) => !isHorizontal(border))
  if (vertical.length === 0) return undefined
  // A row cut off by a page break has side borders but none above or below
  const ys = uniqueEdges([
    ...horizontal.map((b) => middle(b.top, b.bottom)),
    Math.min(...vertical.map((b) => b.top)),
    Math.max(...vertical.map((b) => b.bottom)),
  ])
  const xs = uniqueEdges(vertical.map((b) => middle(b.x, b.right)))
  const rowCount = ys.length - 1
  const columnCount = xs.length - 1
  if (rowCount < 2 || columnCount < 2) return undefined

  const at = (values: number[], index: number) => values[index] ?? 0
  const hasBorderBelow = (row: number, column: number) => {
    const y = at(ys, row + 1)
    const x = middle(at(xs, column), at(xs, column + 1))
    return horizontal.some(
      (b) =>
        Math.abs(middle(b.top, b.bottom) - y) <= TOLERANCE_PT &&
        b.x <= x &&
        b.right >= x,
    )
  }
  const hasBorderRight = (row: number, column: number) => {
    const x = at(xs, column + 1)
    const y = middle(at(ys, row), at(ys, row + 1))
    return vertical.some(
      (b) =>
        Math.abs(middle(b.x, b.right) - x) <= TOLERANCE_PT &&
        b.top <= y &&
        b.bottom >= y,
    )
  }

  const taken = new Set<string>()
  const cells: RuledCell[] = []
  for (let row = 0; row < rowCount; row++) {
    for (let column = 0; column < columnCount; column++) {
      if (taken.has(`${row},${column}`)) continue
      let colspan = 1
      while (
        column + colspan < columnCount &&
        !taken.has(`${row},${column + colspan}`) &&
        !hasBorderRight(row, column + colspan - 1)
      ) {
        colspan += 1
      }
      let rowspan = 1
      while (
        row + rowspan < rowCount &&
        Array.from({ length: colspan }, (_, offset) => column + offset).every(
          (c) =>
            !hasBorderBelow(row + rowspan - 1, c) &&
            !taken.has(`${row + rowspan},${c}`),
        )
      ) {
        rowspan += 1
      }
      for (let r = row; r < row + rowspan; r++) {
        for (let c = column; c < column + colspan; c++) taken.add(`${r},${c}`)
      }
      cells.push({
        row,
        column,
        rowspan,
        colspan,
        x: at(xs, column),
        right: at(xs, column + colspan),
        top: at(ys, row),
        bottom: at(ys, row + rowspan),
      })
    }
  }
  return {
    rowCount,
    cells,
    x: at(xs, 0),
    right: at(xs, columnCount),
    top: at(ys, 0),
    bottom: at(ys, rowCount),
  }
}
