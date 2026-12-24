import type * as PdfJsModule from "pdfjs-dist"
import type { PDFPageProxy } from "pdfjs-dist"
import { MAX_DOCUMENT_PDF_PAGES } from "~/schemas/ai"

import type { PdfImage, PdfPage, PdfSegment } from "./pdfLayout"
import type { Box } from "./ruledTables"
import type { ParserResult } from "./types"
import { DocumentError } from "./errors"
import { BundledPdfjsAssets, PDFJS_WORKER_URL } from "./pdfjsAssets"
import { isDrawnBullet, layOutPdf } from "./pdfLayout"
import { MAX_BORDER_WIDTH_PT } from "./ruledTables"

type Matrix = [number, number, number, number, number, number]
type PdfJs = typeof PdfJsModule

const MIN_IMAGE_EDGE_PT = 40
const MIN_CHART_PATHS = 40
const FULL_PAGE_RATIO = 0.85
const FINGERPRINT_EDGE = 16

export const parsePdf = async (file: File): Promise<ParserResult> => {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs")
  pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL

  const task = pdfjs.getDocument({
    data: await file.arrayBuffer(),
    BinaryDataFactory: BundledPdfjsAssets,
    // Includes font names, which show what's bold
    fontExtraProperties: true,
  })
  try {
    const pdf = await task.promise.catch(() => {
      throw new DocumentError("cannotOpen")
    })
    if (pdf.numPages > MAX_DOCUMENT_PDF_PAGES) {
      throw new DocumentError("tooLong")
    }

    const pages: PdfPage[] = []
    let hasChart = false
    let unreadableCount = 0
    const sidewaysText = new Set<string>()
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number)
      const { pathCount, images, boxes, dots, unreadableImages } =
        await readGraphics(pdfjs, page)
      const { segments, sideways } = await readText(pdfjs, page)
      unreadableCount += unreadableImages
      if (sideways) sidewaysText.add(sideways)
      hasChart ||= pathCount > MIN_CHART_PATHS
      const { width, height } = page.getViewport({ scale: 1 })
      pages.push({
        width,
        height,
        segments,
        boxes,
        dots,
        images,
      })
      page.cleanup()
    }

    const scannedPages = pages.flatMap((page, index) =>
      page.segments.length === 0 &&
      page.images.some((image) => isFullPage(image, page))
        ? [index + 1]
        : [],
    )
    const { pages: contentPages, removedCount } = withoutBackgroundImages(pages)
    const visualCount = removedCount + unreadableCount
    const { units, runningText } = layOutPdf(contentPages)
    return {
      units,
      pageCount: pdf.numPages,
      notices: [
        ...[...runningText, ...sidewaysText].map((text) => ({
          type: "leftOut" as const,
          text,
        })),
        ...(scannedPages.length > 0
          ? [{ type: "scannedPages" as const, pages: scannedPages }]
          : []),
        ...(visualCount > 0
          ? [{ type: "visualsNotAdded" as const, count: visualCount }]
          : []),
        ...(hasChart ? [{ type: "undetectedVisuals" as const }] : []),
      ],
    }
  } finally {
    await task.destroy()
  }
}

const isFullPage = (
  { x, right, top, bottom }: Box,
  { width, height }: PdfPage,
): boolean => (right - x) * (bottom - top) >= width * height * FULL_PAGE_RATIO

// Compares pixels because different photos often have the same dimensions
const getFingerprint = (image: ImageBitmap): string => {
  const canvas = document.createElement("canvas")
  canvas.width = FINGERPRINT_EDGE
  canvas.height = FINGERPRINT_EDGE
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) throw new Error("Canvas isn't available")
  context.drawImage(image, 0, 0, FINGERPRINT_EDGE, FINGERPRINT_EDGE)
  const { data } = context.getImageData(
    0,
    0,
    FINGERPRINT_EDGE,
    FINGERPRINT_EDGE,
  )
  return `${image.width}x${image.height}:${data.join()}`
}

/**
 * Leaves out logos that repeat across pages, and pictures that fill a page.
 * Counts each distinct one, except scans, which are reported by page.
 */
const withoutBackgroundImages = (
  pages: PdfPage[],
): { pages: PdfPage[]; removedCount: number } => {
  const fingerprints = new Map<PdfImage, string>()
  const pagesByFingerprint = new Map<string, Set<PdfPage>>()
  for (const page of pages) {
    for (const image of page.images) {
      const fingerprint = getFingerprint(image.image)
      fingerprints.set(image, fingerprint)
      pagesByFingerprint.set(
        fingerprint,
        (pagesByFingerprint.get(fingerprint) ?? new Set()).add(page),
      )
    }
  }

  const removed = new Set<string>()
  const contentPages = pages.map((page) => ({
    ...page,
    images: page.images.filter((image) => {
      const fingerprint = fingerprints.get(image) ?? ""
      const isRepeatedLogo =
        (pagesByFingerprint.get(fingerprint)?.size ?? 0) > 1 &&
        image.bottom - image.top <= page.height * 0.15
      if (!isRepeatedLogo && !isFullPage(image, page)) return true
      const isScan = page.segments.length === 0 && isFullPage(image, page)
      if (!isScan) removed.add(fingerprint)
      return false
    }),
  }))
  return { pages: contentPages, removedCount: removed.size }
}

const readText = async (
  pdfjs: PdfJs,
  page: PDFPageProxy,
): Promise<{ segments: PdfSegment[]; sideways: string }> => {
  const viewport = page.getViewport({ scale: 1 })
  const { items } = await page.getTextContent()
  const fontNames = new Set(
    items.flatMap((item) => ("fontName" in item ? [item.fontName] : [])),
  )
  const fontStyles = new Map(
    await Promise.all(
      [...fontNames].map(
        async (name) => [name, await getFontStyle(page, name)] as const,
      ),
    ),
  )
  const annotations = (await page.getAnnotations()) as {
    subtype: string
    url?: string
    rect: number[]
  }[]
  const links = annotations.flatMap(({ subtype, url, rect }) => {
    if (subtype !== "Link" || !url) return []
    const [left = 0, low = 0, right = 0, high = 0] = rect
    const [x1 = 0, y1 = 0] = viewport.convertToViewportPoint(
      left,
      low,
    ) as number[]
    const [x2 = 0, y2 = 0] = viewport.convertToViewportPoint(
      right,
      high,
    ) as number[]
    return [
      {
        url,
        x: Math.min(x1, x2),
        right: Math.max(x1, x2),
        top: Math.min(y1, y2),
        bottom: Math.max(y1, y2),
      },
    ]
  })

  const sideways: string[] = []
  const segments = items.flatMap((item): PdfSegment[] => {
    if (!("str" in item) || !item.str.trim()) return []
    const { str, width, fontName, transform } = item
    const [a, b, , , x, y] = pdfjs.Util.transform(
      viewport.transform,
      transform,
    ) as Matrix
    const fontSize = Math.hypot(a, b)
    if (Math.abs(b) > Math.abs(a)) {
      sideways.push(str.trim())
      return []
    }
    const segment: PdfSegment = {
      text: str,
      x,
      right: x + width,
      top: y - fontSize * 0.8,
      bottom: y + fontSize * 0.2,
      fontSize,
      isBold: fontStyles.get(fontName)?.isBold ?? false,
      isItalic: fontStyles.get(fontName)?.isItalic ?? false,
    }
    return links.reduce<PdfSegment[]>(
      (pieces, link) => pieces.flatMap((piece) => splitAtLink(piece, link)),
      [segment],
    )
  })
  return { segments, sideways: sideways.join(" ") }
}

interface PdfFont {
  /** For example "ABCDEF+Arial-BoldMT". */
  name?: string
  bold?: boolean
  black?: boolean
  italic?: boolean
}

const getFontStyle = async (page: PDFPageProxy, fontName: string) => {
  const font = await new Promise<PdfFont | null>((resolve) => {
    // pdf.js types only the first callback
    const get = page.commonObjs.get.bind(page.commonObjs) as (
      ...args: unknown[]
    ) => void
    get(fontName, resolve, () => resolve(null))
  })
  const name = font?.name ?? ""
  return {
    isBold:
      !!font?.bold || !!font?.black || /bold|black|heavy|demi/i.test(name),
    isItalic: !!font?.italic || /italic|oblique/i.test(name),
  }
}

/**
 * Marks the part of a line that a link covers. PDFs say where a link is, not
 * which letters it holds, so this estimates and then snaps to whole words.
 */
const splitAtLink = (
  segment: PdfSegment,
  link: { url: string; x: number; right: number; top: number; bottom: number },
): PdfSegment[] => {
  const middle = (segment.top + segment.bottom) / 2
  const width = segment.right - segment.x
  const isOnLine = middle > link.top && middle < link.bottom
  const covered =
    Math.min(link.right, segment.right) - Math.max(link.x, segment.x)
  if (segment.href || !isOnLine || width <= 0 || covered <= 1) return [segment]
  if (covered > width * 0.95) return [{ ...segment, href: link.url }]

  const { text } = segment
  const toIndex = (x: number) =>
    Math.round(
      (Math.max(0, Math.min(width, x - segment.x)) / width) * text.length,
    )
  const snap = (index: number) => {
    const boundaries = [...text.matchAll(/\s+|$/g)].flatMap((match) => [
      match.index,
      match.index + match[0].length,
    ])
    return [0, ...boundaries].reduce((best, boundary) =>
      Math.abs(boundary - index) < Math.abs(best - index) ? boundary : best,
    )
  }
  const start = snap(toIndex(link.x))
  const end = text.slice(0, snap(toIndex(link.right))).trimEnd().length
  if (end <= start) return [segment]

  const slice = (from: number, to: number, href?: string): PdfSegment[] =>
    to > from
      ? [
          {
            ...segment,
            text: text.slice(from, to),
            x: segment.x + (from / text.length) * width,
            right: segment.x + (to / text.length) * width,
            href,
          },
        ]
      : []
  return [
    ...slice(0, start),
    ...slice(start, end, link.url),
    ...slice(end, text.length),
  ]
}

const readGraphics = async (
  pdfjs: PdfJs,
  page: PDFPageProxy,
): Promise<{
  images: PdfImage[]
  boxes: Box[]
  dots: Box[]
  pathCount: number
  unreadableImages: number
}> => {
  const { OPS, Util } = pdfjs
  const viewport = page.getViewport({ scale: 1 })
  const { fnArray, argsArray } = await page.getOperatorList()
  const images: PdfImage[] = []
  const boxes: Box[] = []
  const dots: Box[] = []
  let pathCount = 0
  let unreadableImages = 0
  let matrix = viewport.transform as Matrix
  const stack: Matrix[] = []

  for (const [index, operator] of fnArray.entries()) {
    const args = argsArray[index] as unknown[] | null
    switch (operator) {
      case OPS.save:
        stack.push(matrix)
        break
      case OPS.paintFormXObjectBegin:
        stack.push(matrix)
        if (args?.[0]) matrix = Util.transform(matrix, args[0]) as Matrix
        break
      case OPS.restore:
      case OPS.paintFormXObjectEnd:
        matrix = stack.pop() ?? matrix
        break
      case OPS.transform:
        matrix = Util.transform(matrix, args) as Matrix
        break
      case OPS.constructPath:
        // Paths that only clip aren't drawn, so they aren't borders
        if (args?.[2] && args[0] !== OPS.endPath) {
          const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = args[2] as number[]
          const box = toBox(matrix, x1, y1, x2, y2)
          if (isDrawnBullet(box)) {
            dots.push(box)
            break
          }
          if (getPathLength(args[1]) > MAX_RECTANGLE_PATH_LENGTH) {
            pathCount += 1
            break
          }
          const isShading =
            (args[0] === OPS.fill || args[0] === OPS.eoFill) &&
            Math.min(box.right - box.x, box.bottom - box.top) >
              MAX_BORDER_WIDTH_PT
          if (!isShading) boxes.push(box)
        }
        break
      case OPS.paintImageXObject:
      case OPS.paintInlineImageXObject: {
        // An image fills a 1 by 1 square that the matrix stretches into place
        const box = toBox(matrix, 0, 0, 1, 1)
        if (
          Math.min(box.right - box.x, box.bottom - box.top) < MIN_IMAGE_EDGE_PT
        ) {
          break
        }
        const image = await readImage(pdfjs, page, args?.[0])
        if (image) images.push({ ...box, image })
        else unreadableImages += 1
        break
      }
    }
  }
  return { images, boxes, dots, pathCount, unreadableImages }
}

const toBox = (
  [a, b, c, d, e, f]: Matrix,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): Box => {
  const xs = [x1, x2].flatMap((x) => [y1, y2].map((y) => a * x + c * y + e))
  const ys = [x1, x2].flatMap((x) => [y1, y2].map((y) => b * x + d * y + f))
  return {
    x: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  }
}

const MAX_RECTANGLE_PATH_LENGTH = 16
const getPathLength = (path: unknown): number => {
  const data = Array.isArray(path) ? (path as unknown[])[0] : path
  return data && typeof data === "object" && "length" in data
    ? Number(data.length)
    : 0
}

interface PdfImageData {
  bitmap?: ImageBitmap | null
  data?: Uint8Array | Uint8ClampedArray | null
  kind?: number
  width: number
  height: number
}

const readImage = async (
  { ImageKind }: PdfJs,
  page: PDFPageProxy,
  source: unknown,
): Promise<ImageBitmap | undefined> => {
  const image = (
    typeof source === "string"
      ? await new Promise((resolve) => {
          // Images used on several pages are kept apart, under a "g_" name
          const store = source.startsWith("g_") ? page.commonObjs : page.objs
          store.get(source, resolve)
        })
      : source
  ) as PdfImageData | null
  if (!image) return undefined
  // pdf.js closes its own bitmap when the page is cleaned up, so copy it
  if (image.bitmap) return createImageBitmap(image.bitmap)
  if (!image.data) return undefined

  const { data, width, height, kind } = image
  const pixels = new Uint8ClampedArray(width * height * 4).fill(255)
  if (kind === ImageKind.RGBA_32BPP) {
    pixels.set(data.subarray(0, pixels.length))
  } else if (kind === ImageKind.RGB_24BPP) {
    for (let pixel = 0; pixel < width * height; pixel++) {
      pixels.set(data.subarray(pixel * 3, pixel * 3 + 3), pixel * 4)
    }
  } else {
    return undefined
  }
  return createImageBitmap(new ImageData(pixels, width, height))
}
