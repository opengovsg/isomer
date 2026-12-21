import type {
  DatabasePageSchemaType,
  IsomerSchema,
} from "@opengovsg/isomer-components"
import type { Static } from "@sinclair/typebox"
import { Box, Flex, useDisclosure } from "@chakra-ui/react"
import { Button } from "@opengovsg/design-system-react"
import {
  getScopedSchema,
  ISOMER_USABLE_PAGE_LAYOUTS,
} from "@opengovsg/isomer-components"
import { isEmpty, isEqual } from "lodash-es"
import { useCallback } from "react"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { useSavePageBlob } from "~/features/editing-experience/hooks/useSavePageBlob"
import { useQueryParse } from "~/hooks/useQueryParse"
import { ajv } from "~/utils/ajv"

import { pageSchema } from "../../schema"
import { DiscardChangesModal } from "../DiscardChangesModal"
import { ErrorProvider, useBuilderErrors } from "../form-builder/ErrorProvider"
import FormBuilder from "../form-builder/FormBuilder"
import { DrawerHeader } from "./DrawerHeader"

const databasePageDatabaseSchema = getScopedSchema({
  layout: ISOMER_USABLE_PAGE_LAYOUTS.Database,
  scope: "page.database",
})

const validateFn = ajv.compile<Static<typeof databasePageDatabaseSchema>>(
  databasePageDatabaseSchema,
)

export default function DatabaseEditorStateDrawer(): JSX.Element {
  const {
    isOpen: isDiscardChangesModalOpen,
    onOpen: onDiscardChangesModalOpen,
    onClose: onDiscardChangesModalClose,
  } = useDisclosure()
  const {
    setDrawerState,
    savedPageState,
    setPreviewPageState,
    previewPageState,
  } = useEditorDrawerContext()

  const { pageId, siteId } = useQueryParse(pageSchema)
  const { savePageBlob, isSavingPage: isPending } = useSavePageBlob({
    pageId,
    siteId,
  })

  const handleSaveChanges = useCallback(() => {
    void savePageBlob({
      pageState: previewPageState,
      onAfterCommit: () => setDrawerState({ state: "root" }),
    })
  }, [previewPageState, savePageBlob, setDrawerState])

  const handleChange = (data: unknown) => {
    const newPageState = {
      ...previewPageState,
      page: {
        ...previewPageState.page,
        database: data,
      },
    } as IsomerSchema

    setPreviewPageState(newPageState)
  }

  const handleDiscardChanges = () => {
    setPreviewPageState(savedPageState)
    onDiscardChangesModalClose()
    setDrawerState({ state: "root" })
  }

  return (
    <>
      <DiscardChangesModal
        isOpen={isDiscardChangesModalOpen}
        onClose={onDiscardChangesModalClose}
        onDiscard={handleDiscardChanges}
      />

      <Flex flexDir="column" position="relative" h="100%" w="100%">
        <DrawerHeader
          isDisabled={isPending}
          onBackClick={() => {
            if (!isEqual(previewPageState, savedPageState)) {
              onDiscardChangesModalOpen()
            } else {
              handleDiscardChanges()
            }
          }}
          label="Edit database"
        />

        <ErrorProvider>
          <Box px="1.5rem" py="1rem" flex={1} overflow="auto">
            <Box mb="1rem">
              <FormBuilder<Static<typeof databasePageDatabaseSchema>>
                schema={databasePageDatabaseSchema}
                validateFn={validateFn}
                data={
                  (previewPageState as unknown as DatabasePageSchemaType).page
                    .database
                }
                handleChange={(data) => handleChange(data)}
              />
            </Box>
          </Box>
          <Box
            bgColor="base.canvas.default"
            boxShadow="md"
            py="1.5rem"
            px="2rem"
          >
            <SaveButton onClick={handleSaveChanges} isLoading={isPending} />
          </Box>
        </ErrorProvider>
      </Flex>
    </>
  )
}

const SaveButton = ({
  onClick,
  isLoading,
}: {
  onClick: () => void
  isLoading: boolean
}) => {
  const { errors } = useBuilderErrors()

  return (
    <Button
      w="100%"
      isLoading={isLoading}
      isDisabled={!isEmpty(errors)}
      onClick={onClick}
    >
      Save changes
    </Button>
  )
}
