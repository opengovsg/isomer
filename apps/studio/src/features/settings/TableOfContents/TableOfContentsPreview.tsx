import type { TableOfContentsDisplay } from "@opengovsg/isomer-components"
import type { UnwrapTagged } from "type-fest"
import type { RouterOutput } from "~/utils/trpc"
import { Box, Skeleton, TabList, Text } from "@chakra-ui/react"
import { Infobox, Tab, Tabs } from "@opengovsg/design-system-react"
import { merge } from "lodash-es"
import { useState } from "react"
import { SHARED_TAB_STYLES } from "~/features/editing-experience/components/preview/EditSettingsPreview"
import Preview from "~/features/editing-experience/components/preview/Preview"
import { ViewportContainer } from "~/features/editing-experience/components/preview/ViewportContainer"
import { ViewportProvider } from "~/features/editing-experience/components/preview/ViewportProvider"
import contentLayoutPreview from "~/features/editing-experience/data/contentLayoutPreview.json"
import { withSuspense } from "~/hocs/withSuspense"
import { trpc } from "~/utils/trpc"

type TableOfContentsPage = NonNullable<
  RouterOutput["site"]["getTableOfContents"]["typicalPage"]
>

interface PagePreviewProps {
  siteId: number
  pageId: number
  display: TableOfContentsDisplay
}

// One of the site's own pages, in its own layout, with the unpublished choice.
const SuspendablePagePreview = ({
  siteId,
  pageId,
  display,
}: PagePreviewProps) => {
  const [{ content, permalink, title, updatedAt }] =
    trpc.page.readPageAndBlob.useSuspenseQuery({ pageId, siteId })

  return (
    <Preview
      {...merge(content, { page: { title } })}
      overrides={{ site: { tableOfContents: { display } } }}
      siteId={siteId}
      resourceId={pageId}
      permalink={permalink}
      lastModified={updatedAt.toISOString()}
    />
  )
}

const PagePreview = withSuspense(
  SuspendablePagePreview,
  <Skeleton width="100%" height="100%" />,
)

// Fallback for sites where no published page has a table of contents yet.
const SuspendableSamplePagePreview = ({
  siteId,
  display,
}: Omit<PagePreviewProps, "pageId">) => {
  const [{ id }] = trpc.page.getRootPage.useSuspenseQuery({ siteId })

  return (
    <Preview
      {...(contentLayoutPreview as UnwrapTagged<PrismaJson.BlobJsonContent>)}
      overrides={{ site: { tableOfContents: { display } } }}
      siteId={siteId}
      resourceId={Number(id)}
      permalink="/"
      lastModified={new Date().toISOString()}
    />
  )
}

const SamplePagePreview = withSuspense(
  SuspendableSamplePagePreview,
  <Skeleton width="100%" height="100%" />,
)

interface TableOfContentsPreviewProps {
  siteId: number
  display: TableOfContentsDisplay
  typicalPage: TableOfContentsPage | null
  longestPage: TableOfContentsPage | null
}

// "Most pages" is the site's typical page and "Longest page" the one least
// likely to fit in a row, so the admin sees the usual and the worst case.
export const TableOfContentsPreview = ({
  siteId,
  display,
  typicalPage,
  longestPage,
}: TableOfContentsPreviewProps) => {
  const [tabIndex, setTabIndex] = useState(0)
  const hasPages = !!typicalPage && !!longestPage
  // With a single page, both tabs would show the same one, so they are hidden.
  const hasTabs = hasPages && typicalPage.id !== longestPage.id
  const shownPage = tabIndex === 1 ? longestPage : typicalPage

  return (
    <Box bg="base.canvas.backdrop" h="full">
      <ViewportProvider>
        <ViewportContainer
          siteId={siteId}
          header={
            hasTabs ? (
              // Same joined tabs as the Colours preview's Homepage / Content page.
              <Tabs
                pt="1.5rem"
                px="2rem"
                w="full"
                display="flex"
                index={tabIndex}
                onChange={setTabIndex}
              >
                <TabList
                  aria-label="Preview page"
                  w="full"
                  gap={0}
                  textTransform="none"
                >
                  <Tab borderLeftRadius="4px" {...SHARED_TAB_STYLES}>
                    <Text textStyle="subhead-2">Most pages</Text>
                  </Tab>
                  <Tab {...SHARED_TAB_STYLES} borderRightRadius="4px">
                    <Text textStyle="subhead-2">Longest page</Text>
                  </Tab>
                </TabList>
              </Tabs>
            ) : (
              !hasPages && (
                <Box pt="1.5rem" px="2rem">
                  {/* Same corners as the toolbar below it */}
                  <Infobox variant="info" size="sm" borderRadius="8px">
                    This is a sample page. None of your published pages have a
                    table of contents yet.
                  </Infobox>
                </Box>
              )
            )
          }
        >
          {shownPage ? (
            <PagePreview
              key={shownPage.id}
              siteId={siteId}
              pageId={Number(shownPage.id)}
              display={display}
            />
          ) : (
            <SamplePagePreview siteId={siteId} display={display} />
          )}
        </ViewportContainer>
      </ViewportProvider>
    </Box>
  )
}
