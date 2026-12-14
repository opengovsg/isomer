import type { ResourceItemContent } from "~/schemas/resource"
import { atom } from "jotai"

export const moveResourceAtom = atom<null | ResourceItemContent>(null)

export const hasContentEditAtom = atom(false)

export const hoveredBlockIndexAtom = atom<number | null>(null)

// Block to flash-highlight in the preview after a click-to-scroll — decoupled
// from `hoveredBlockIndexAtom` since selecting a block can unmount its hover
// source (e.g. switching drawer state) well before the scroll settles.
export const flashBlockIndexAtom = atom<number | null>(null)

export const previewIframeDocumentAtom = atom<Document | null>(null)
