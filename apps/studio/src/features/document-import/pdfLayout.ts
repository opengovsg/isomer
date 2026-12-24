import type { Box, RuledTable } from "./ruledTables"
import type { ParsedUnit, ProseNode } from "./types"
import { findRuledTables } from "./ruledTables"

export interface PdfSegment {
  text: string
  x: number
  right: number
  top: number
  bottom: number
  fontSize: number
  isBold: boolean
  isItalic: boolean
  href?: string
}

export interface PdfImage {
  image: ImageBitmap
  x: number
  right: number
  top: number
  bottom: number
}

export interface PdfPage {
  width: number
  height: number
  segments: PdfSegment[]
  images: PdfImage[]
  boxes: Box[]
  dots: Box[]
}

interface TextBlock {
  type: "text"
  page: number
  lines: PdfSegment[][]
  x: number
  right: number
  top: number
  bottom: number
  fontSize: number
  isBold: boolean
  /** Beside other text, in what may be a table that we couldn't rebuild. */
  isCell?: boolean
}
type Block =
  | TextBlock
  | (PdfImage & { type: "image"; page: number })
  | { type: "node"; page: number; top: number; bottom: number; node: ProseNode }

const MARGIN_RATIO = 0.1
const COLUMN_GAP_RATIO = 0.7
const CERTAIN_COLUMN_GAP_RATIO = 2.5
const HEADING_SIZE_RATIO = 1.12
const MAX_HEADING_LENGTH = 200
const MAX_BOLD_HEADING_LENGTH = 200
// A bullet character at the start, then space. Includes the private-use
// characters that Word's Symbol and Wingdings bullets become.
const BULLET = /^[•◦▪▫‣⁃●○■□➢➤✓\-–*o\uE000-\uF8FF]\s+/
// "1." or "1)" at the start, then space
const NUMBER = /^(\d{1,3})[.)]\s+/
// "3", "Page 3", "Page 3 of 9", "3 / 9" or "- 3 -", and nothing else
const PAGE_NUMBER =
  /^[-–\s]*(?:page\s*)?\d{1,3}(?:\s*(?:of|\/)\s*\d{1,3})?[-–\s]*$/i
// Chinese, Japanese and Korean text has no spaces between lines
const CJK = /[\u3000-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uFF00-\uFFEF]/

// A label that hangs beside its text: "Q1.", "A:", "(a)", "ii.", "3)" or "1.2"
const HANGING_LABEL =
  /^(?:\(?(?:[a-z]|[ivx]{1,4}|\d{1,3})[.):]+|[QA]\d{1,3}|[QA]\d{0,3}[.:)]|\d{1,3}(?:\.\d{1,3})+\.?)$/i

const segmentText = (segments: PdfSegment[]) =>
  segments
    .map(({ text }) => text)
    .join("")
    .trim()

const blockText = ({ lines }: TextBlock) => lines.map(segmentText).join(" ")

const isMarker = (text: string) =>
  BULLET.test(`${text.trim()} `) || HANGING_LABEL.test(text.trim())

const overlap = (a1: number, a2: number, b1: number, b2: number) =>
  Math.min(a2, b2) - Math.max(a1, b1)

const isSameLine = (a: PdfSegment, b: PdfSegment) =>
  overlap(a.top, a.bottom, b.top, b.bottom) >
    Math.min(a.bottom - a.top, b.bottom - b.top) * 0.5 &&
  b.x > a.right - b.fontSize

const getGap = (a: PdfSegment, b: PdfSegment) => (b.x - a.right) / b.fontSize

// Some programs, such as Chrome, draw bullets instead of typing them.
const MIN_DRAWN_BULLET_PT = 1.5
const MAX_DRAWN_BULLET_PT = 8
const MAX_DRAWN_BULLET_GAP_PT = 24

export const isDrawnBullet = (box: Box) => {
  const width = box.right - box.x
  const height = box.bottom - box.top
  return (
    Math.min(width, height) >= MIN_DRAWN_BULLET_PT &&
    Math.max(width, height) <= MAX_DRAWN_BULLET_PT &&
    Math.abs(width - height) < 1
  )
}

const withDrawnBullets = ({ segments, dots }: PdfPage): PdfSegment[] =>
  segments.map((segment) => {
    const isBulleted = dots.some((dot) => {
      const gap = segment.x - dot.right
      const y = (dot.top + dot.bottom) / 2
      return (
        gap > 0 &&
        gap < MAX_DRAWN_BULLET_GAP_PT &&
        y > segment.top &&
        y < segment.bottom &&
        !segments.some(
          (other) =>
            other !== segment &&
            other.right <= segment.x + 1 &&
            other.right > dot.x &&
            y > other.top &&
            y < other.bottom,
        )
      )
    })
    return isBulleted ? { ...segment, text: `• ${segment.text}` } : segment
  })

const toLines = (segments: PdfSegment[]): PdfSegment[][] => {
  const wholeLines: PdfSegment[][] = []
  for (const segment of segments) {
    const line = wholeLines.at(-1)
    const previous = line?.at(-1)
    if (line && previous && isSameLine(previous, segment)) line.push(segment)
    else wholeLines.push([segment])
  }

  const splitLines = wholeLines.map((wholeLine) => {
    const wideGaps = wholeLine.filter((segment, index) => {
      const previous = wholeLine[index - 1]
      return previous && getGap(previous, segment) >= COLUMN_GAP_RATIO
    })
    const alignedGaps = wideGaps.filter(({ x }) =>
      wholeLines.some(
        (other) =>
          other !== wholeLine &&
          other.some((segment, index) => {
            const previous = other[index - 1]
            return (
              Math.abs(segment.x - x) < 2 &&
              previous &&
              getGap(previous, segment) >= COLUMN_GAP_RATIO
            )
          }),
      ),
    )
    const isJustified =
      wideGaps.length >= 2 && alignedGaps.length <= wideGaps.length / 2

    const lines: PdfSegment[][] = []
    for (const segment of wholeLine) {
      const line = lines.at(-1)
      const previous = line?.at(-1)
      if (!line || !previous) {
        lines.push([segment])
        continue
      }
      const gap = getGap(previous, segment)
      const isAfterMarker = isMarker(segmentText(line))
      const isColumn =
        !isAfterMarker &&
        gap >= (isJustified ? CERTAIN_COLUMN_GAP_RATIO : COLUMN_GAP_RATIO)
      if (isColumn) {
        lines.push([segment])
        continue
      }
      const needsSpace =
        (gap > 0.15 || isAfterMarker) &&
        !/\s$/.test(previous.text) &&
        !/^\s/.test(segment.text)
      line.push(needsSpace ? { ...segment, text: ` ${segment.text}` } : segment)
    }
    return lines.filter((line) => segmentText(line))
  })

  return splitLines.flatMap((lines, index) => {
    const isAlone =
      (splitLines[index - 1]?.length ?? 1) < 2 &&
      (splitLines[index + 1]?.length ?? 1) < 2
    const isCertain = lines.some((line, position) => {
      const previous = lines[position - 1]?.at(-1)
      return (
        previous &&
        line[0] &&
        getGap(previous, line[0]) >= CERTAIN_COLUMN_GAP_RATIO
      )
    })
    if (lines.length < 2 || !isAlone || isCertain) return lines
    return [
      lines.flatMap((line, position) =>
        line.map((segment, i) =>
          position > 0 && i === 0
            ? { ...segment, text: ` ${segment.text.trimStart()}` }
            : segment,
        ),
      ),
    ]
  })
}

const toBlock = (line: PdfSegment[], page: number): TextBlock => ({
  type: "text",
  page,
  lines: [line],
  x: line[0]?.x ?? 0,
  right: Math.max(...line.map(({ right }) => right)),
  top: Math.min(...line.map(({ top }) => top)),
  bottom: Math.max(...line.map(({ bottom }) => bottom)),
  fontSize: Math.max(...line.map(({ fontSize }) => fontSize)),
  isBold: line.every(({ isBold, text }) => isBold || !text.trim()),
})

const getFirstWordWidth = ({ x, right, lines }: TextBlock) => {
  const text = lines.map(segmentText).join(" ")
  return ((right - x) * (text.split(/\s/)[0]?.length ?? 0)) / text.length
}

const getColumnRight = (lines: TextBlock[], x: number) => {
  const rights = lines
    .filter((line) => Math.abs(line.x - x) < 40)
    .map(({ right }) => right)
    .toSorted((a, b) => a - b)
  return rights[Math.floor(rights.length * 0.75)] ?? 0
}

const canContinue = (
  block: TextBlock,
  line: TextBlock,
  columnRight: number,
): boolean => {
  const text = blockText(line)
  const gap = line.top - block.bottom
  const lastRight = Math.max(
    ...(block.lines.at(-1) ?? []).map(({ right }) => right),
  )
  const isBreakOnPurpose =
    !line.isBold &&
    lastRight + getFirstWordWidth(line) + block.fontSize * 3 < columnRight
  return (
    !isBreakOnPurpose &&
    Math.abs(line.fontSize - block.fontSize) < 0.6 &&
    line.isBold === block.isBold &&
    gap > -block.fontSize * 0.5 &&
    gap < block.fontSize * 0.75 &&
    line.top > block.top &&
    overlap(line.x, line.right, block.x, block.right) > 0 &&
    !BULLET.test(text) &&
    !NUMBER.test(text)
  )
}

const toTextBlocks = (segments: PdfSegment[], page: number): TextBlock[] => {
  const blocks: TextBlock[] = []
  const lines = toLines(segments).map((line) => toBlock(line, page))
  for (const next of lines) {
    const block = blocks.at(-1)
    if (!block || !canContinue(block, next, getColumnRight(lines, next.x))) {
      blocks.push(next)
      continue
    }
    block.lines.push(...next.lines)
    block.x = Math.min(block.x, next.x)
    block.right = Math.max(block.right, next.right)
    block.bottom = next.bottom
  }
  return blocks
}

const toInline = (block: TextBlock, { isPlain = false } = {}): ProseNode[] => {
  const nodes: ProseNode[] = []
  block.lines.forEach((line, lineIndex) => {
    line.forEach((segment, index) => {
      let { text } = segment
      const previous = nodes.at(-1)
      if (index === 0 && lineIndex > 0 && previous?.text) {
        const isHyphenatedWord =
          /\p{L}-$/u.test(previous.text) && /^\p{Ll}/u.test(text)
        const isUnspacedScript =
          CJK.test(previous.text.slice(-1)) && CJK.test(text.slice(0, 1))
        if (
          !isHyphenatedWord &&
          !isUnspacedScript &&
          !/\s$/.test(previous.text)
        )
          text = ` ${text}`
      }
      const marks: NonNullable<ProseNode["marks"]> = isPlain
        ? []
        : [
            ...(segment.isBold ? [{ type: "bold" }] : []),
            ...(segment.isItalic ? [{ type: "italic" }] : []),
          ]
      if (segment.href) {
        marks.push({ type: "link", attrs: { href: segment.href } })
      }
      if (
        previous?.text &&
        JSON.stringify(previous.marks) === JSON.stringify(marks)
      ) {
        previous.text += text
      } else {
        nodes.push({ type: "text", text, marks })
      }
    })
  })
  return nodes
}

const withoutMarker = (nodes: ProseNode[], marker: string): ProseNode[] => {
  let remaining = marker.trimEnd().length
  let hasStarted = false
  return nodes.flatMap((node) => {
    let text = node.text ?? ""
    if (!hasStarted) {
      text = text.trimStart()
      const removed = Math.min(remaining, text.length)
      text = text.slice(removed)
      remaining -= removed
      if (remaining === 0) text = text.trimStart()
      hasStarted = text.length > 0
    }
    return text ? [{ ...node, text }] : []
  })
}

const withTables = (
  blocks: TextBlock[],
): (TextBlock | { row: TextBlock[]; table?: ProseNode })[] => {
  const rows: TextBlock[][] = []
  for (const block of blocks) {
    const row = rows.at(-1)
    const isInRow = row?.every((cell) => {
      const shared = overlap(block.top, block.bottom, cell.top, cell.bottom)
      const height = Math.min(block.bottom - block.top, cell.bottom - cell.top)
      return (
        shared > height * 0.5 &&
        overlap(block.x, block.right, cell.x, cell.right) <= 0
      )
    })
    if (row && isInRow) row.push(block)
    else rows.push([block])
  }

  const result: ReturnType<typeof withTables> = []
  let index = 0
  while (index < rows.length) {
    const first = rows[index] ?? []
    if (first.length < 2) {
      result.push(...first)
      index += 1
      continue
    }
    let end = index
    while ((rows[end]?.length ?? 0) >= 2) end += 1
    const run = rows.slice(index, end)
    const table = run.length >= 2 ? toTable(run) : undefined
    if (table) result.push({ row: run.flat(), table })
    else result.push(...run.map((row) => ({ row })))
    index = end
  }
  return result
}

const toTable = (rows: TextBlock[][]): ProseNode | undefined => {
  const columnCount = Math.max(...rows.map((row) => row.length))
  const columns = rows
    .filter((row) => row.length === columnCount)
    .reduce<{ x: number; right: number }[]>((ranges, row) => {
      const sorted = row.toSorted((a, b) => a.x - b.x)
      return sorted.map(({ x, right }, index) => ({
        x: Math.min(x, ranges[index]?.x ?? x),
        right: Math.max(right, ranges[index]?.right ?? right),
      }))
    }, [])
  const isAligned = columns.every((_, column) => {
    const cells = rows
      .filter((row) => row.length === columnCount)
      .flatMap((row) => row.toSorted((a, b) => a.x - b.x)[column] ?? [])
    const isTogether = (values: number[]) =>
      Math.max(...values) - Math.min(...values) < 4
    return (
      isTogether(cells.map(({ x }) => x)) ||
      isTogether(cells.map(({ right }) => right))
    )
  })
  if (!isAligned) return undefined
  const isDistinct = columns.every(
    ({ x }, index) => index === 0 || x >= (columns[index - 1]?.right ?? 0),
  )
  if (!isDistinct) return undefined

  const grid = rows.map((row) => {
    const cells: (TextBlock | undefined)[] = columns.map(() => undefined)
    for (const block of row) {
      const matches = columns.flatMap(({ x, right }, index) =>
        overlap(block.x, block.right, x, right) > 0 ? [index] : [],
      )
      const [match] = matches
      if (matches.length !== 1 || match === undefined || cells[match]) {
        return undefined
      }
      cells[match] = block
    }
    return cells
  })
  if (grid.some((row) => !row)) return undefined

  const hasHeader = rows[0]?.every(({ isBold }) => isBold)
  return {
    type: "table",
    content: grid.map((row, rowIndex) => ({
      type: "tableRow",
      content: (row ?? []).map((block) => ({
        type: rowIndex === 0 && hasHeader ? "tableHeader" : "tableCell",
        content: [
          {
            type: "paragraph",
            content: block
              ? toInline(block, { isPlain: hasHeader && rowIndex === 0 })
              : [],
          },
        ],
      })),
    })),
  }
}

const getCentre = ({ x, right, top, bottom }: Box) => ({
  x: (x + right) / 2,
  y: (top + bottom) / 2,
})
const isInside = (inner: Box, outer: Box) => {
  const { x, y } = getCentre(inner)
  return x > outer.x && x < outer.right && y > outer.top && y < outer.bottom
}

const toRuledTableNode = (
  { rowCount, cells }: RuledTable,
  segments: PdfSegment[],
  page: number,
): ProseNode => {
  const filled = cells.map((cell) => ({
    ...cell,
    blocks: toTextBlocks(
      segments.filter((segment) => isInside(segment, cell)),
      page,
    ),
  }))
  const hasHeader = filled
    .filter(({ row }) => row === 0)
    .every(({ blocks }) => blocks.every(({ isBold }) => isBold))
  return {
    type: "table",
    content: Array.from({ length: rowCount }, (_, row) => ({
      type: "tableRow",
      content: filled
        .filter((cell) => cell.row === row)
        .map(({ blocks, colspan, rowspan }) => ({
          type: hasHeader && row === 0 ? "tableHeader" : "tableCell",
          attrs: { colspan, rowspan },
          content: blocks.map((block) => ({
            type: "paragraph",
            content: toInline(block, { isPlain: hasHeader && row === 0 }),
          })),
        })),
    })).filter(({ content }) => content.length > 0),
  }
}

const findRunningText = (pages: { height: number; blocks: TextBlock[] }[]) => {
  const isAtEdge = (block: TextBlock) => {
    const height = pages[block.page]?.height ?? 0
    return (
      block.bottom < height * MARGIN_RATIO ||
      block.top > height * (1 - MARGIN_RATIO)
    )
  }
  const getKey = (block: TextBlock) => blockText(block).replace(/\d+/g, "#")
  const pagesByKey = new Map<string, Set<number>>()
  for (const block of pages.flatMap(({ blocks }) => blocks)) {
    if (!isAtEdge(block)) continue
    const key = getKey(block)
    pagesByKey.set(key, (pagesByKey.get(key) ?? new Set()).add(block.page))
  }
  return {
    isPageNumber: (block: TextBlock) =>
      isAtEdge(block) && PAGE_NUMBER.test(blockText(block)),
    isRunningText: (block: TextBlock) =>
      isAtEdge(block) && (pagesByKey.get(getKey(block))?.size ?? 0) > 1,
  }
}

const getBodySize = (blocks: TextBlock[]) => {
  const counts = new Map<number, number>()
  for (const block of blocks) {
    const size = Math.round(block.fontSize * 2) / 2
    counts.set(size, (counts.get(size) ?? 0) + blockText(block).length)
  }
  return [...counts].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? 0
}

const insertByPosition = (blocks: Block[], inserted: Block[]): Block[] => {
  const result = [...blocks]
  for (const block of inserted) {
    const middle = (block.top + block.bottom) / 2
    const index = result.findLastIndex(
      ({ top, bottom }) => (top + bottom) / 2 <= middle,
    )
    result.splice(index + 1, 0, block)
  }
  return result
}

export const layOutPdf = (
  pdfPages: PdfPage[],
): { units: ParsedUnit[]; runningText: string[] } => {
  const pages = pdfPages.map((page) => ({
    ...page,
    segments: withDrawnBullets(page),
  }))
  const tablePages = pages.map(({ boxes, segments }, page) =>
    findRuledTables(boxes).flatMap((table) => {
      const inside = segments.filter((segment) => isInside(segment, table))
      return inside.length > 0
        ? [{ table, node: toRuledTableNode(table, inside, page) }]
        : []
    }),
  )
  const textPages = pages.map(({ height, segments }, page) => ({
    height,
    blocks: toTextBlocks(
      segments.filter(
        (segment) =>
          !tablePages[page]?.some(({ table }) => isInside(segment, table)),
      ),
      page,
    ),
  }))
  const { isPageNumber, isRunningText } = findRunningText(textPages)
  const runningText = new Set<string>()
  const bodyPages = textPages.map(({ blocks }) =>
    blocks.filter((block) => {
      if (isPageNumber(block)) return false
      if (!isRunningText(block)) return true
      runningText.add(blockText(block))
      return false
    }),
  )

  const bodySize = getBodySize(bodyPages.flat())
  const isLarge = ({ fontSize }: TextBlock) =>
    fontSize >= bodySize * HEADING_SIZE_RATIO
  const isHeading = (block: TextBlock) => {
    const text = blockText(block)
    if (isLarge(block)) return text.length <= MAX_HEADING_LENGTH
    return (
      block.isBold &&
      text.length <= MAX_BOLD_HEADING_LENGTH &&
      !/[.,;:]$/.test(text) &&
      !BULLET.test(text)
    )
  }
  const largeSizes = [
    ...new Set(
      bodyPages
        .flat()
        .filter((block) => isLarge(block) && isHeading(block))
        .map(({ fontSize }) => Math.round(fontSize)),
    ),
  ].toSorted((a, b) => b - a)

  const units: ParsedUnit[] = []
  let list:
    | { type: string; nextNumber: number; x: number; items: ProseNode[] }
    | undefined
  let openParagraph: { block: TextBlock; content: ProseNode[] } | undefined

  const addText = (block: TextBlock, position?: string) => {
    const text = blockText(block)
    const previous = openParagraph
    openParagraph = undefined

    if (!position && isHeading(block)) {
      list = undefined
      const rank = isLarge(block)
        ? largeSizes.indexOf(Math.round(block.fontSize))
        : largeSizes.length
      units.push({
        type: "content",
        node: {
          type: "heading",
          attrs: { level: Math.min(rank + 2, 6) },
          content: toInline(block, { isPlain: true }),
        },
      })
      return
    }

    const bullet = BULLET.exec(text)?.[0]
    const number = NUMBER.exec(text)
    const marker = bullet ?? number?.[0]
    if (!position && marker) {
      const type = bullet ? "unorderedList" : "orderedList"
      const value = Number(number?.[1] ?? 0)
      const item: ProseNode = {
        type: "listItem",
        content: [
          {
            type: "paragraph",
            content: withoutMarker(toInline(block), marker),
          },
        ],
      }
      const parent = list?.items.at(-1)
      if (list && parent && block.x > list.x + block.fontSize) {
        const nested = parent.content?.at(-1)
        if (nested?.type === type) nested.content?.push(item)
        else {
          parent.content?.push({
            type,
            ...(number && { attrs: { start: value } }),
            content: [item],
          })
        }
        return
      }
      if (list?.type === type && (bullet || value === list.nextNumber)) {
        list.items.push(item)
        list.nextNumber = value + 1
        return
      }
      list = { type, nextNumber: value + 1, x: block.x, items: [item] }
      units.push({
        type: "content",
        node: {
          type,
          ...(number && { attrs: { start: value } }),
          content: list.items,
        },
      })
      return
    }

    list = undefined
    const content = toInline(block)
    if (
      !position &&
      previous &&
      previous.block.page + 1 === block.page &&
      !/[.!?:;]$/.test(blockText(previous.block)) &&
      /^\p{Ll}/u.test(text)
    ) {
      previous.content.push({ type: "text", text: " ", marks: [] }, ...content)
      return
    }
    units.push({
      type: "content",
      node: { type: "paragraph", content },
      position,
    })
    if (!position) openParagraph = { block, content }
  }

  bodyPages.forEach((blocks, page) => {
    const textAndTables = withTables(blocks).flatMap((entry): Block[] => {
      if (!("row" in entry)) return [entry]
      const { row, table } = entry
      if (!table) return row.map((block) => ({ ...block, isCell: true }))
      return [
        {
          type: "node",
          page,
          top: Math.min(...row.map(({ top }) => top)),
          bottom: Math.max(...row.map(({ bottom }) => bottom)),
          node: table,
        },
      ]
    })
    const inserted: Block[] = [
      ...(pages[page]?.images ?? []).map((image) => ({
        type: "image" as const,
        page,
        ...image,
      })),
      ...(tablePages[page] ?? []).map(({ table: { top, bottom }, node }) => ({
        type: "node" as const,
        page,
        top,
        bottom,
        node,
      })),
    ]
    for (const block of insertByPosition(textAndTables, inserted)) {
      if (block.type === "image") {
        units.push({ type: "image", image: block.image })
      } else if (block.type === "node") {
        list = undefined
        openParagraph = undefined
        units.push({ type: "content", node: block.node })
      } else {
        addText(
          block,
          block.isCell
            ? `p${page + 1} x${Math.max(0, Math.round(block.x))} y${Math.max(0, Math.round(block.top))}`
            : undefined,
        )
      }
    }
  })

  return { units, runningText: [...runningText] }
}
