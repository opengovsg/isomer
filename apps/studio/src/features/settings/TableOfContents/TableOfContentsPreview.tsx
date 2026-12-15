import type { TableOfContentsDisplay } from "@opengovsg/isomer-components"
import type { UnwrapTagged } from "type-fest"
import type { RouterOutput } from "~/utils/trpc"
import { Box, Skeleton, TabList, Text } from "@chakra-ui/react"
import { Tab, Tabs } from "@opengovsg/design-system-react"
import { merge } from "lodash-es"
import { useState } from "react"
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
  const pages = [
    { label: "Most pages", page: typicalPage },
    { label: "Longest page", page: longestPage },
  ]
  const hasPages = !!typicalPage && !!longestPage
  const shownPage = pages[tabIndex]?.page ?? typicalPage

  return (
    <Box bg="base.canvas.backdrop" h="full">
      <ViewportProvider>
        <ViewportContainer
          siteId={siteId}
          header={
            hasPages && (
              <Tabs
                size="sm"
                px="2rem"
                pt="1rem"
                w="full"
                index={tabIndex}
                onChange={setTabIndex}
              >
                <TabList aria-label="Preview page" borderBottom="none">
                  {pages.map(({ label }) => (
                    <Tab key={label} mx={0}>
                      <Text textStyle="subhead-3">{label}</Text>
                    </Tab>
                  ))}
                </TabList>
              </Tabs>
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
