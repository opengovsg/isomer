import type { IsomerComponent } from "@opengovsg/isomer-components"
import { Box, Flex, HStack, useDisclosure } from "@chakra-ui/react"
import { Button, IconButton } from "@opengovsg/design-system-react"
import { getComponentSchema } from "@opengovsg/isomer-components"
import { isEmpty, isEqual } from "lodash-es"
import { useCallback, useMemo, useState } from "react"
import { BiTrash } from "react-icons/bi"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { useSavePageBlobWithAssetUpload } from "~/features/editing-experience/hooks/useSavePageBlobWithAssetUpload"
import { useQueryParse } from "~/hooks/useQueryParse"
import { ajv } from "~/utils/ajv"

import { pageSchema } from "../../schema"
import { DeleteBlockModal } from "../DeleteBlockModal"
import { DiscardChangesModal } from "../DiscardChangesModal"
import { ErrorProvider, useBuilderErrors } from "../form-builder/ErrorProvider"
import FormBuilder from "../form-builder/FormBuilder"
import { DrawerHeader } from "./DrawerHeader"

export default function ComplexEditorStateDrawer(): JSX.Element {
  const {
    isOpen: isDeleteBlockModalOpen,
    onOpen: onDeleteBlockModalOpen,
    onClose: onDeleteBlockModalClose,
  } = useDisclosure()
  const {
    isOpen: isDiscardChangesModalOpen,
    onOpen: onDiscardChangesModalOpen,
    onClose: onDiscardChangesModalClose,
  } = useDisclosure()
  const {
    addedBlockIndex,
    setAddedBlockIndex,
    setDrawerState,
    currActiveIdx,
    savedPageState,
    setSavedPageState,
    previewPageState,
    setPreviewPageState,
    modifiedAssets,
    setModifiedAssets,
  } = useEditorDrawerContext()
  const [isDeletingBlock, setIsDeletingBlock] = useState(false)

  const { pageId, siteId } = useQueryParse(pageSchema)

  const { savePageBlob, savePageBlobWithAssetUpload, isSaving } =
    useSavePageBlobWithAssetUpload({
      pageId,
      siteId,
    })

  const handleDeleteBlock = useCallback(async () => {
    const currentBlock = savedPageState.content[currActiveIdx]
    const updatedBlocks = Array.from(savedPageState.content)

    // For childrenpages blocks, hide instead of delete
    if (currentBlock?.type === "childrenpages") {
      updatedBlocks[currActiveIdx] = {
        ...currentBlock,
        isHidden: true,
      }
    } else {
      updatedBlocks.splice(currActiveIdx, 1)
    }

    const newPageState = {
      ...previewPageState,
      content: updatedBlocks,
    }

    // NOTE: Reset drawer before committing page state on success.
    setDrawerState({ state: "root" })
    setAddedBlockIndex(null)
    setIsDeletingBlock(true)
    try {
      const didSave = await savePageBlob({
        pageState: newPageState,
      })
      if (didSave) {
        onDeleteBlockModalClose()
      }
    } finally {
      setIsDeletingBlock(false)
    }
  }, [
    currActiveIdx,
    onDeleteBlockModalClose,
    previewPageState,
    savePageBlob,
    savedPageState.content,
    setAddedBlockIndex,
    setDrawerState,
  ])

  const handleDiscardChanges = useCallback(() => {
    if (addedBlockIndex !== null) {
      const updatedBlocks = Array.from(savedPageState.content)
      updatedBlocks.splice(addedBlockIndex, 1)
      const newPageState = {
        ...previewPageState,
        content: updatedBlocks,
      }
      setSavedPageState(newPageState)
      setPreviewPageState(newPageState)
    } else {
      setPreviewPageState(savedPageState)
    }
    setAddedBlockIndex(null)
    onDiscardChangesModalClose()
    setDrawerState({ state: "root" })
  }, [
    addedBlockIndex,
    onDiscardChangesModalClose,
    previewPageState,
    savedPageState,
    setAddedBlockIndex,
    setDrawerState,
    setPreviewPageState,
    setSavedPageState,
  ])

  const handleChange = useCallback(
    (data: IsomerComponent) => {
      setPreviewPageState((oldPageState) => {
        const updatedBlocks = Array.from(oldPageState.content)
        updatedBlocks[currActiveIdx] = data

        const newPageState = {
          ...oldPageState,
          content: updatedBlocks,
        }
        return newPageState
      })
    },
    [currActiveIdx, setPreviewPageState],
  )

  const handleSave = useCallback(async () => {
    await savePageBlobWithAssetUpload({
      previewPageState,
      setPreviewPageState,
      modifiedAssets,
      setModifiedAssets,
      uploadBlockIdx: currActiveIdx,
      onAfterCommit: () => {
        setDrawerState({ state: "root" })
        setAddedBlockIndex(null)
      },
    })
  }, [
    currActiveIdx,
    modifiedAssets,
    previewPageState,
    savePageBlobWithAssetUpload,
    setAddedBlockIndex,
    setDrawerState,
    setModifiedAssets,
    setPreviewPageState,
  ])

  const component = previewPageState.content[currActiveIdx]
  const componentType = component?.type
  const pageLayout = previewPageState.layout
  // NOTE: Memoised so the schema identity is stable across renders.
  // getComponentSchema returns a fresh object per call; passing a new schema
  // to JsonForms on every render makes its internal resync effect fire on each
  // parent re-render, replacing in-progress form state with the (stale) data
  // prop. Async writes (e.g. uploaded image src, which arrives ~10ms later via
  // JsonForms' debounced onChange) get silently erased before reaching us.
  const { subSchema, validateFn } = useMemo(() => {
    if (!componentType) return { subSchema: undefined, validateFn: undefined }
    const schema = getComponentSchema({
      component: componentType,
      layout: pageLayout,
    })
    return {
      subSchema: schema,
      validateFn: ajv.compile<IsomerComponent>(schema),
    }
  }, [componentType, pageLayout])

  if (currActiveIdx === -1 || currActiveIdx > previewPageState.content.length) {
    return <></>
  }

  if (!component || !subSchema || !validateFn) {
    return <></>
  }

  const componentName = subSchema.title || "component"

  return (
    <>
      <DeleteBlockModal
        itemName={componentName}
        isOpen={isDeleteBlockModalOpen}
        onClose={onDeleteBlockModalClose}
        onDelete={handleDeleteBlock}
        isDeleting={isDeletingBlock || isSaving}
      />

      <DiscardChangesModal
        isOpen={isDiscardChangesModalOpen}
        onClose={onDiscardChangesModalClose}
        onDiscard={handleDiscardChanges}
      />

      <Flex flexDir="column" position="relative" h="100%" w="100%">
        <DrawerHeader
          isDisabled={isSaving}
          onBackClick={() => {
            if (!isEqual(previewPageState, savedPageState)) {
              onDiscardChangesModalOpen()
            } else {
              handleDiscardChanges()
            }
          }}
          label={`Edit ${componentName}`}
        />
        <ErrorProvider>
          <Box flex={1} overflow="auto" px="1.5rem" py="1rem">
            <Box mb="1rem">
              <FormBuilder<IsomerComponent>
                schema={subSchema}
                validateFn={validateFn}
                data={component}
                handleChange={handleChange}
              />
            </Box>
          </Box>
          <Box
            bgColor="base.canvas.default"
            boxShadow="md"
            py="1.5rem"
            px="2rem"
          >
            <HStack spacing="0.75rem">
              <IconButton
                icon={<BiTrash fontSize="1.25rem" />}
                variant="outline"
                colorScheme="critical"
                aria-label="Delete block"
                onClick={onDeleteBlockModalOpen}
              />
              <Box w="100%">
                <SaveButton
                  onClick={handleSave}
                  isLoading={isSaving}
                  isNonEditableBlock={
                    component.type === "antiscambanner" &&
                    // Exclude the "just added this block" case so Save can persist the insert (discard would remove it).
                    !(
                      addedBlockIndex !== null &&
                      addedBlockIndex === currActiveIdx
                    )
                  }
                />
              </Box>
            </HStack>
          </Box>
        </ErrorProvider>
      </Flex>
    </>
  )
}

const SaveButton = ({
  onClick,
  isLoading,
  isNonEditableBlock,
}: {
  onClick: () => void | Promise<void>
  isLoading: boolean
  isNonEditableBlock: boolean
}) => {
  const { errors } = useBuilderErrors()

  return (
    <Button
      w="100%"
      isLoading={isLoading}
      isDisabled={isNonEditableBlock || !isEmpty(errors)}
      onClick={() => void onClick()}
    >
      Save changes
    </Button>
  )
}
