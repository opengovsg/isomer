import type { NextPageWithLayout } from "~/lib/types"
import { Grid, GridItem } from "@chakra-ui/react"
import { PermissionsBoundary } from "~/components/AuthWrappers"
import { EditorDrawerProvider } from "~/contexts/EditorDrawerContext"
import { EditPageDrawer } from "~/features/editing-experience/components/Drawer/EditPageDrawer"
import { EditingLockedOverlay } from "~/features/editing-experience/components/EditingLockedOverlay"
import { EditPageCarouselPreviewProvider } from "~/features/editing-experience/components/preview/EditPageCarouselPreviewProvider"
import { EditPagePreview } from "~/features/editing-experience/components/preview/EditPagePreview"
import { ViewportProvider } from "~/features/editing-experience/components/preview/ViewportProvider"
import { UnsavedPageChangesGuard } from "~/features/editing-experience/components/UnsavedPageChangesGuard"
import { useContentEditTracker } from "~/features/editing-experience/hooks/useContentEditSurvey/useContentEditTracker"
import { useLeftEditorSurveyTracker } from "~/features/editing-experience/hooks/useContentEditSurvey/useLeftEditorSurveyTracker"
import { pageSchema } from "~/features/editing-experience/schema"
import { useQueryParse } from "~/hooks/useQueryParse"
import { useResourceLocalViewHistory } from "~/hooks/useResourceLocalViewHistory"
import { PageEditingLayout } from "~/templates/layouts/PageEditingLayout"
import { trpc } from "~/utils/trpc"
import { ResourceType } from "~prisma/generated/generatedEnums"

const EditPage: NextPageWithLayout = () => {
  const { pageId, siteId } = useQueryParse(pageSchema)

  const { upsert } = useResourceLocalViewHistory({ siteId: String(siteId) })
  upsert({ resourceId: String(pageId) })

  const [{ content: page, type, updatedAt, title }] =
    trpc.page.readPageAndBlob.useSuspenseQuery(
      {
        pageId,
        siteId,
      },
      { refetchOnWindowFocus: false },
    )

  const [permalink] = trpc.page.getFullPermalink.useSuspenseQuery(
    {
      pageId,
      siteId,
    },
    { refetchOnWindowFocus: false },
  )

  return (
    <EditorDrawerProvider
      initialPageState={page}
      type={type}
      permalink={permalink}
      siteId={siteId}
      pageId={pageId}
      updatedAt={updatedAt}
      title={title}
    >
      <PageEditingView pageId={pageId} siteId={siteId} />
    </EditorDrawerProvider>
  )
}

interface PageEditingViewProps {
  pageId: number
  siteId: number
}

const PageEditingView = ({ pageId, siteId }: PageEditingViewProps) => {
  useContentEditTracker()
  useLeftEditorSurveyTracker()

  return (
    <ViewportProvider>
      <UnsavedPageChangesGuard />
      <EditPageCarouselPreviewProvider>
        <Grid h="full" w="100%" templateColumns="repeat(3, 1fr)" gap={0}>
          <GridItem
            colSpan={1}
            overflow="auto"
            minW="28rem"
            position="relative"
          >
            <EditPageDrawer />
            <EditingLockedOverlay pageId={pageId} siteId={siteId} />
          </GridItem>
          <GridItem colSpan={2}>
            <EditPagePreview />
          </GridItem>
        </Grid>
      </EditPageCarouselPreviewProvider>
    </ViewportProvider>
  )
}

EditPage.getLayout = (page) => {
  return (
    <PermissionsBoundary
      resourceType={ResourceType.Page}
      page={PageEditingLayout(page)}
    />
  )
}

export default EditPage
