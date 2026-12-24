import type { TableOfContentsDisplay } from "@opengovsg/isomer-components"
import type { NextPageWithLayout } from "~/lib/types"
import { useDisclosure, VStack } from "@chakra-ui/react"
import { useToast } from "@opengovsg/design-system-react"
import { useState } from "react"
import { BiListUl } from "react-icons/bi"
import { PermissionsBoundary } from "~/components/AuthWrappers"
import {
  SettingsEditorGridItem,
  SettingsGrid,
  SettingsPreviewGridItem,
} from "~/components/Settings"
import { ISOMER_SUPPORT_EMAIL } from "~/constants/misc"
import {
  BRIEF_TOAST_SETTINGS,
  SETTINGS_TOAST_MESSAGES,
} from "~/constants/toast"
import { ErrorProvider } from "~/features/editing-experience/components/form-builder/ErrorProvider"
import { UnsavedSettingModal } from "~/features/editing-experience/components/UnsavedSettingModal"
import { siteSchema } from "~/features/editing-experience/schema"
import { SettingsEditingLayout } from "~/features/settings/SettingsEditingLayout"
import { SettingsHeader } from "~/features/settings/SettingsHeader"
import {
  PublishTableOfContentsModal,
  TableOfContentsDisplayField,
  TableOfContentsPreview,
} from "~/features/settings/TableOfContents"
import { useNavigationEffect } from "~/hooks/useNavigationEffect"
import { useQueryParse } from "~/hooks/useQueryParse"
import { captureSiteEvent } from "~/lib/posthogCapture"
import { SiteSettingsLayout } from "~/templates/layouts/SiteSettingsLayout"
import { trpc } from "~/utils/trpc"
import { ResourceType } from "~prisma/generated/generatedEnums"

const TableOfContentsSettingsPage: NextPageWithLayout = () => {
  const { siteId: rawSiteId } = useQueryParse(siteSchema)
  const siteId = Number(rawSiteId)
  const trpcUtils = trpc.useUtils()
  const toast = useToast(BRIEF_TOAST_SETTINGS)

  const [{ display: savedDisplay, pageCount, typicalPage, longestPage }] =
    trpc.site.getTableOfContents.useSuspenseQuery({ siteId })
  // Only an unpublished choice is kept here, so the page follows the saved
  // setting when someone else publishes a change.
  const [draftDisplay, setDraftDisplay] =
    useState<TableOfContentsDisplay | null>(null)
  const display = draftDisplay ?? savedDisplay
  const isDirty = display !== savedDisplay

  const {
    isOpen: isPublishModalOpen,
    onOpen: onPublishModalOpen,
    onClose: onPublishModalClose,
  } = useDisclosure()

  const [nextUrl, setNextUrl] = useState("")
  const isUnsavedModalOpen = !!nextUrl
  useNavigationEffect({
    isOpen: isUnsavedModalOpen,
    isDirty,
    callback: setNextUrl,
  })

  const { mutate: saveTableOfContents, isPending: isSaving } =
    trpc.site.setTableOfContents.useMutation({
      onSuccess: async (_data, { display: publishedDisplay }) => {
        // "settings_saved" fires when Publish is pressed, before the admin
        // confirms. This one fires only once the choice is published.
        captureSiteEvent("table_of_contents_display_saved", siteId, {
          display: publishedDisplay,
        })
        onPublishModalClose()
        toast({
          ...SETTINGS_TOAST_MESSAGES.success,
          status: "success",
        })
        await trpcUtils.site.getTableOfContents.invalidate({ siteId })
        setDraftDisplay(null)
        await trpcUtils.site.getConfig.invalidate({ id: siteId })
      },
      onError: () => {
        toast({
          status: "error",
          title: "Error saving table of contents.",
          description: `If this persists, please report this issue at ${ISOMER_SUPPORT_EMAIL}`,
        })
      },
    })

  return (
    <ErrorProvider>
      <UnsavedSettingModal
        isOpen={isUnsavedModalOpen}
        onClose={() => setNextUrl("")}
        nextUrl={nextUrl}
      />
      <PublishTableOfContentsModal
        isOpen={isPublishModalOpen}
        onClose={onPublishModalClose}
        onConfirm={() => saveTableOfContents({ siteId, display })}
        isLoading={isSaving}
        display={display}
        pageCount={pageCount}
      />
      <SettingsGrid>
        <SettingsEditorGridItem as={SettingsEditingLayout}>
          <SettingsHeader
            title="Table of contents"
            icon={BiListUl}
            onClick={onPublishModalOpen}
            isDisabled={!isDirty}
          />
          <VStack w="100%" align="stretch">
            <TableOfContentsDisplayField
              value={display}
              onChange={(nextDisplay) =>
                setDraftDisplay(
                  nextDisplay === savedDisplay ? null : nextDisplay,
                )
              }
            />
          </VStack>
        </SettingsEditorGridItem>
        <SettingsPreviewGridItem>
          <TableOfContentsPreview
            siteId={siteId}
            display={display}
            typicalPage={typicalPage}
            longestPage={longestPage}
          />
        </SettingsPreviewGridItem>
      </SettingsGrid>
    </ErrorProvider>
  )
}

TableOfContentsSettingsPage.getLayout = (page) => {
  return (
    <PermissionsBoundary
      resourceType={ResourceType.RootPage}
      page={SiteSettingsLayout(page)}
    />
  )
}

export default TableOfContentsSettingsPage
