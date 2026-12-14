import type { ResourceItemContent } from "~/schemas/resource"
import { atom } from "jotai"

export const moveResourceAtom = atom<null | ResourceItemContent>(null)

export const hasContentEditAtom = atom(false)

export const hoveredBlockIndexAtom = atom<number | null>(null)

export const flashBlockIndexAtom = atom<number | null>(null)

export const previewIframeDocumentAtom = atom<Document | null>(null)
