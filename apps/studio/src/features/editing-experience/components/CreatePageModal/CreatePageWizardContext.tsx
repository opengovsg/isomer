import type { UseDisclosureReturn } from "@chakra-ui/react"
import type { IsomerSchema } from "@opengovsg/isomer-components"
import type { PropsWithChildren } from "react"
import { useToast } from "@opengovsg/design-system-react"
import { TRPCClientError } from "@trpc/client"
import { merge } from "lodash-es"
import { useRouter } from "next/router"
import { createContext, useContext, useMemo, useState } from "react"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import articleLayoutPreview from "~/features/editing-experience/data/articleLayoutPreview.json"
import contentLayoutPreview from "~/features/editing-experience/data/contentLayoutPreview.json"
import databaseLayoutPreview from "~/features/editing-experience/data/databaseLayoutPreview.json"
import { useZodForm } from "~/lib/form"
import { captureSiteEvent } from "~/lib/posthogCapture"
import { DOCUMENT_PAGE_LAYOUTS } from "~/schemas/ai"
import { createPageSchema } from "~/schemas/page"
import { trpc } from "~/utils/trpc"

import type { Layout } from "./constants"
import { LAYOUT_RENDER_DATA } from "./constants"
import { useDocumentPage } from "./useDocumentPage"

export enum CreatePageFlowStates {
  Start = "start",
  Layout = "layout",
  Details = "details",
}

export type PageSource = "scratch" | "document"

const createPageFormSchema = createPageSchema.omit({
  siteId: true,
  folderId: true,
  content: true,
})

interface CreatePageWizardProps extends Pick<UseDisclosureReturn, "onClose"> {
  siteId: number
  folderId?: number
}

type CreatePageWizardContextReturn = ReturnType<
  typeof useCreatePageWizardContext
>

const CreatePageWizardContext = createContext<
  CreatePageWizardContextReturn | undefined
>(undefined)

export const useCreatePageWizard = (): CreatePageWizardContextReturn => {
  const context = useContext(CreatePageWizardContext)
  if (!context) {
    throw new Error(
      `useCreatePageWizard must be used within a CreatePageWizardProvider component`,
    )
  }
  return context
}

const useCreatePageWizardContext = ({
  siteId,
  folderId,
  onClose,
}: CreatePageWizardProps) => {
  const [currentStep, setCurrentStep] = useState<CreatePageFlowStates>(
    CreatePageFlowStates.Start,
  )

  const utils = trpc.useUtils()
  const router = useRouter()
  const getEditorUrl = (pageId: string) => `/sites/${siteId}/pages/${pageId}`

  const preloadEditor = (pageId: string) => {
    const page = { siteId, pageId: Number(pageId) }
    void router.prefetch(getEditorUrl(pageId))
    void utils.page.readPageAndBlob.prefetch(page)
    void utils.page.getFullPermalink.prefetch(page)
    void utils.page.readPage.prefetch(page)
  }

  const [isOpeningEditor, setIsOpeningEditor] = useState(false)
  const handleOpenEditor = async (pageId: string) => {
    setIsOpeningEditor(true)
    try {
      await router.push(getEditorUrl(pageId))
      onClose()
    } finally {
      setIsOpeningEditor(false)
    }
  }

  const [source, setSource] = useState<PageSource>("scratch")
  const {
    upload,
    selectFile,
    rejectFile,
    build,
    createFromDocument,
    cancelBuild,
    onRevealed,
  } = useDocumentPage({ siteId, folderId, onSaved: preloadEditor })
  const toast = useToast()

  const formMethods = useZodForm({
    schema: createPageFormSchema,
    defaultValues: {
      title: "",
      permalink: "",
      layout: "content",
    },
  })

  const [layout, title] = formMethods.watch(["layout", "title"])
  const { data, isLoading: isPermalinkLoading } =
    trpc.resource.getWithFullPermalink.useQuery(
      {
        siteId,
        resourceId: folderId ? String(folderId) : "",
      },
      { enabled: !!folderId },
    )

  const layoutPreviewJson: IsomerSchema = useMemo(() => {
    let jsonPreview
    switch (layout) {
      case "content":
        jsonPreview = contentLayoutPreview
        break
      case "article":
        jsonPreview = articleLayoutPreview
        break
      case "database":
        jsonPreview = databaseLayoutPreview
        break
    }
    return merge(jsonPreview, {
      page: {
        title: title || "Page title here",
      },
    }) as IsomerSchema
  }, [layout, title])

  const { mutate, isPending } = trpc.page.createPage.useMutation({
    onSuccess: async () => {
      await utils.resource.listWithoutRoot.invalidate()
      onClose()
    },
    // TODO: Error handling
  })

  const handleCreateFromDocument = formMethods.handleSubmit(
    async (values) => {
      if (upload.status !== "ready") {
        if (upload.status === "empty") {
          rejectFile(new Error("Upload a document to continue."))
        }
        return
      }
      try {
        const page = await createFromDocument(upload.document, values)
        if (!page) return
        captureSiteEvent("page_created", siteId, {
          has_parent_folder: !!folderId,
          layout: values.layout,
          created_from: "document",
        })
        void utils.resource.listWithoutRoot.invalidate()
      } catch (error) {
        const code =
          error instanceof TRPCClientError
            ? (error.data as { code?: string } | null)?.code
            : undefined
        const message = error instanceof Error ? error.message : ""
        if (code === "CONFLICT") {
          formMethods.setError("permalink", { message })
          return
        }
        toast({
          status: "error",
          title: "We couldn't create your page",
          description:
            code === "TOO_MANY_REQUESTS"
              ? message
              : "Your document and page details are still here. Try again.",
          ...BRIEF_TOAST_SETTINGS,
        })
      }
    },
    () => {
      if (upload.status === "empty") {
        rejectFile(new Error("Upload a document to continue."))
      }
    },
  )

  const handleCreateFromScratch = formMethods.handleSubmit((values) => {
    mutate(
      {
        siteId,
        folderId,
        ...values,
      },
      {
        onSuccess: ({ pageId }) => {
          captureSiteEvent("page_created", siteId, {
            has_parent_folder: !!folderId,
            layout: values.layout,
          })
          void router.push(`/sites/${siteId}/pages/${pageId}`)
        },
        onError: (error) => {
          if (error.data?.code === "CONFLICT") {
            formMethods.setError(
              "permalink",
              { message: error.message },
              { shouldFocus: true },
            )
          } else {
            console.error(error)
          }
        },
      },
    )
  })

  const handleStart = (newSource: PageSource) => {
    setSource(newSource)
    if (newSource === "document" && layout === "database") {
      formMethods.setValue("layout", "content")
    }
    setCurrentStep(CreatePageFlowStates.Layout)
  }

  const handleBackToStartScreen = () => {
    setCurrentStep(CreatePageFlowStates.Start)
  }

  const handleNextToDetailScreen = () => {
    setCurrentStep(CreatePageFlowStates.Details)
  }

  const handleBackToLayoutScreen = () => {
    setCurrentStep(CreatePageFlowStates.Layout)
  }

  return {
    siteId,
    currentStep,
    formMethods,
    handleCreatePage:
      source === "document"
        ? handleCreateFromDocument
        : handleCreateFromScratch,
    source,
    layoutOptions:
      source === "document"
        ? DOCUMENT_PAGE_LAYOUTS
        : (Object.keys(LAYOUT_RENDER_DATA) as Layout[]),
    upload,
    selectFile,
    rejectFile,
    build,
    cancelBuild,
    onRevealed,
    isOpeningEditor,
    handleOpenEditor,
    handleStart,
    handleBackToStartScreen,
    isLoading: isPending || (!!folderId && isPermalinkLoading),
    handleNextToDetailScreen,
    handleBackToLayoutScreen,
    layoutPreviewJson,
    onClose,
    currentLayout: layout,
    fullPermalink: !!folderId ? data?.fullPermalink : "",
  }
}

export const CreatePageWizardProvider = ({
  children,
  ...passthroughProps
}: PropsWithChildren<CreatePageWizardProps>): JSX.Element => {
  const values = useCreatePageWizardContext(passthroughProps)
  return (
    <CreatePageWizardContext.Provider value={values}>
      {children}
    </CreatePageWizardContext.Provider>
  )
}
