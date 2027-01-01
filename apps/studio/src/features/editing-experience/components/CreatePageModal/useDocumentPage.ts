import type { z } from "zod"
import type { ParsedDocument } from "~/features/document-import/types"
import type { createPageSchema, NEW_PAGE_LAYOUT_VALUES } from "~/schemas/page"
import type { RouterOutput } from "~/utils/trpc"
import { useEffect, useRef, useState } from "react"
import { DocumentError } from "~/features/document-import/errors"
import {
  getUsedImageIds,
  placeImages,
} from "~/features/document-import/placeImages"
import { performUpload } from "~/lib/storage/client"
import { DOCUMENT_PAGE_LAYOUTS } from "~/schemas/ai"
import { trpc } from "~/utils/trpc"

import { saveReviewItems } from "../ReviewChecklist/reviewItemsStorage"

export type DocumentUpload =
  | { status: "empty"; error?: string }
  | { status: "reading"; file: File }
  | { status: "ready"; file: File; document: ParsedDocument }

type GeneratedPage = RouterOutput["ai"]["generatePageFromDocument"]

export type PageBuild =
  | { stage: "planning" }
  | {
      stage: "assembling" | "saving"
      preview: GeneratedPage["content"]
    }
  | {
      stage: "ready"
      preview: GeneratedPage["content"]
      pageId: string
    }

type FormValues = Pick<
  z.infer<typeof createPageSchema>,
  "title" | "permalink"
> & { layout: (typeof NEW_PAGE_LAYOUT_VALUES)[number] }

interface UseDocumentPageProps {
  siteId: number
  folderId?: number
  onSaved?: (pageId: string) => void
}

const MAX_REVEAL_WAIT_MS = 25_000

export const useDocumentPage = ({
  siteId,
  folderId,
  onSaved,
}: UseDocumentPageProps) => {
  const { client } = trpc.useUtils()
  const [upload, setUpload] = useState<DocumentUpload>({ status: "empty" })
  const [build, setBuild] = useState<PageBuild>()
  const latestFile = useRef<File>()
  const abortController = useRef<AbortController>()
  const finishReveal = useRef<() => void>()
  const reusableGeneration = useRef<{
    document: ParsedDocument
    layout: string
    title: string
    page: GeneratedPage
  }>()

  const previewUrls = useRef<string[]>([])
  const releasePreviewImages = () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url))
    previewUrls.current = []
  }

  useEffect(
    () => () => {
      abortController.current?.abort()
      releasePreviewImages()
    },
    [],
  )

  const selectFile = async (file: File | undefined) => {
    latestFile.current = file
    if (!file) {
      setUpload({ status: "empty" })
      return
    }
    setUpload({ status: "reading", file })
    try {
      const { parseDocument } =
        await import("~/features/document-import/parseDocument")
      const document = await parseDocument(file)
      if (latestFile.current !== file) return
      setUpload({ status: "ready", file, document })
    } catch (error) {
      if (latestFile.current !== file) return
      rejectFile(
        error instanceof DocumentError
          ? error
          : new DocumentError("cannotOpen"),
      )
    }
  }

  const rejectFile = ({ message }: Error) =>
    setUpload({ status: "empty", error: message })

  const uploadImage = async (file: File, signal: AbortSignal) => {
    const { fileKey, uploadConfig } =
      await client.asset.getPresignedPutUrl.mutate(
        { siteId, fileName: file.name, fileSize: file.size },
        { signal },
      )
    return performUpload(file, fileKey, uploadConfig, signal)
  }

  const createFromDocument = async (
    document: ParsedDocument,
    { title, permalink, layout: chosenLayout }: FormValues,
  ): Promise<{ pageId: string } | undefined> => {
    const layout = DOCUMENT_PAGE_LAYOUTS.find((value) => value === chosenLayout)
    if (!layout) throw new Error("This layout can't be made from a document")

    const controller = new AbortController()
    const { signal } = controller
    abortController.current = controller
    setBuild({ stage: "planning" })
    try {
      const cached = reusableGeneration.current
      const page =
        cached?.document === document &&
        cached.layout === layout &&
        cached.title === title
          ? cached.page
          : await client.ai.generatePageFromDocument.mutate(
              {
                siteId,
                folderId,
                title,
                permalink,
                layout,
                fileType: document.fileType,
                pageCount: document.pageCount,
                units: document.units,
              },
              { signal },
            )
      signal.throwIfAborted()
      reusableGeneration.current = { document, layout, title, page }

      const files = getUsedImageIds(page.content).flatMap((imageId) => {
        const file = document.images.get(imageId)
        return file ? [{ imageId, file }] : []
      })
      const previewPaths = new Map(
        files.map(({ imageId, file }) => {
          const url = URL.createObjectURL(file)
          previewUrls.current.push(url)
          return [imageId, url]
        }),
      )
      const revealed = new Promise<void>((resolve) => {
        finishReveal.current = resolve
        setTimeout(resolve, MAX_REVEAL_WAIT_MS)
        signal.addEventListener("abort", () => resolve())
      })
      setBuild({
        stage: "assembling",
        preview: placeImages(page.content, previewPaths).page,
      })

      const paths = new Map<string, string>()
      await Promise.all(
        files.map(async ({ imageId, file }) => {
          const path = await uploadImage(file, signal).catch(() => undefined)
          if (path) paths.set(imageId, path)
        }),
      )
      signal.throwIfAborted()

      setBuild((current) =>
        current && "preview" in current
          ? { ...current, stage: "saving" }
          : current,
      )
      const placed = placeImages(page.content, paths)
      const { pageId } = await client.page.createPage.mutate({
        siteId,
        folderId,
        title,
        permalink,
        layout,
        content: JSON.stringify(placed.page),
      })
      onSaved?.(pageId)
      saveReviewItems(pageId, [
        ...page.reviewItems,
        ...document.notices,
        ...placed.reviewItems,
      ])
      await revealed
      setBuild((current) =>
        current && "preview" in current
          ? { stage: "ready", preview: current.preview, pageId }
          : current,
      )
      return { pageId }
    } catch (error) {
      setBuild(undefined)
      releasePreviewImages()
      if (signal.aborted) return undefined
      throw error
    }
  }

  return {
    upload,
    selectFile,
    rejectFile,
    build,
    createFromDocument,
    cancelBuild: () => abortController.current?.abort(),
    onRevealed: () => finishReveal.current?.(),
  }
}
