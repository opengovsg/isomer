import type { getLayoutPageSchema } from "@opengovsg/isomer-components"
import type { Static } from "@sinclair/typebox"
import { Box, Flex, Text, useDisclosure } from "@chakra-ui/react"
import { Button, Infobox } from "@opengovsg/design-system-react"
import {
  getScopedSchema,
  ISOMER_USABLE_PAGE_LAYOUTS,
} from "@opengovsg/isomer-components"
import { isEmpty, isEqual } from "lodash-es"
import { useCallback, useMemo } from "react"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { useCanManageCollectionFilters } from "~/features/editing-experience/hooks/canManageCollectionFilters"
import { useSavePageBlob } from "~/features/editing-experience/hooks/useSavePageBlob"
import { useQueryParse } from "~/hooks/useQueryParse"
import { ajv } from "~/utils/ajv"

import { pageSchema } from "../../schema"
import {
  COLLECTION_DISPLAY_SAVED_MESSAGE,
  FILTER_SAVED_MESSAGE,
} from "../constants"
import { DiscardChangesModal } from "../DiscardChangesModal"
import { ErrorProvider, useBuilderErrors } from "../form-builder/ErrorProvider"
import FormBuilder from "../form-builder/FormBuilder"
import { DrawerHeader } from "./DrawerHeader"

export default function CollectionEditorStateDrawer(): JSX.Element {
  const {
    isOpen: isDiscardChangesModalOpen,
    onOpen: onDiscardChangesModalOpen,
    onClose: onDiscardChangesModalClose,
  } = useDisclosure()
  const {
    drawerState,
    setDrawerState,
    savedPageState,
    setPreviewPageState,
    previewPageState,
  } = useEditorDrawerContext()

  const canManageFilters = useCanManageCollectionFilters()
  const { pageId, siteId } = useQueryParse(pageSchema)

  const drawerStateType = useMemo(() => {
    if (drawerState.state !== "collectionEditor") {
      return "display"
    }
    return drawerState.type
  }, [drawerState])

  const { savePageBlob, isSavingPage: isPending } = useSavePageBlob({
    pageId,
    siteId,
    successToastTitle: () =>
      drawerStateType === "filter"
        ? FILTER_SAVED_MESSAGE
        : COLLECTION_DISPLAY_SAVED_MESSAGE,
  })

  const schemaFields = useMemo(() => {
    if (canManageFilters) {
      return drawerStateType === "display"
        ? {
            exclude: ["tagCategories", "tags"],
          }
        : {
            include: ["tagCategories", "tags"],
          }
    }
    return {
      exclude: ["tagCategories", "tags"],
    }
  }, [drawerStateType, canManageFilters])

  const metadataSchema = useMemo(
    () =>
      getScopedSchema({
        layout: ISOMER_USABLE_PAGE_LAYOUTS.Collection,
        scope: "page",
        ...schemaFields,
      }),
    [schemaFields],
  )
  const validateFn = useMemo(
    () =>
      ajv.compile<Static<ReturnType<typeof getLayoutPageSchema>>>(
        metadataSchema,
      ),
    [metadataSchema],
  )

  const handleSaveChanges = useCallback(() => {
    void savePageBlob({
      pageState: previewPageState,
      onAfterCommit: () => setDrawerState({ state: "root" }),
    })
  }, [previewPageState, savePageBlob, setDrawerState])

  const handleChange = (data: unknown) => {
    if (validateFn(data)) {
      setPreviewPageState({
        ...previewPageState,
        page: data,
      })
    }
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
          label={
            drawerStateType === "display"
              ? "Collection display"
              : "Manage filters"
          }
        />

        <ErrorProvider>
          <Box px="1.5rem" py="1rem" flex={1} overflow="auto">
            {drawerStateType === "display" && (
              <Box pb="1rem">
                <Infobox
                  size="sm"
                  borderRadius="0.25rem"
                  border="1px solid"
                  borderColor="utility.feedback.info"
                >
                  <Text textStyle="body-2">
                    To change this Collection's title, go back to the Collection
                    folder view and click on 'Collection settings'.
                  </Text>
                </Infobox>
              </Box>
            )}

            <Box mb="1rem">
              <FormBuilder<Static<typeof metadataSchema>>
                schema={metadataSchema}
                validateFn={validateFn}
                data={previewPageState.page}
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
            <SaveButton isLoading={isPending} onClick={handleSaveChanges} />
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
      onClick={() => {
        if (!isEmpty(errors)) return
        onClick()
      }}
    >
      Save changes
    </Button>
  )
}
