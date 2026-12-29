import type { ProseProps } from "@opengovsg/isomer-components"
import type { JSONContent } from "@tiptap/react"
import { Box, HStack, useDisclosure, VStack } from "@chakra-ui/react"
import { Button, IconButton } from "@opengovsg/design-system-react"
import { isEqual } from "lodash-es"
import { useCallback, useState } from "react"
import { BiTrash } from "react-icons/bi"
import { PROSE_COMPONENT_NAME } from "~/constants/formBuilder"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { useSavePageBlob } from "~/features/editing-experience/hooks/useSavePageBlob"

import { useTextEditor } from "../hooks/useTextEditor/useTextEditor"
import { isValidProse } from "../utils/isValidProse"
import { DeleteBlockModal } from "./DeleteBlockModal"
import { DiscardChangesModal } from "./DiscardChangesModal"
import { DrawerHeader } from "./Drawer/DrawerHeader"
import { TiptapTextEditor } from "./form-builder/renderers/TipTapEditor"

interface TipTapComponentProps {
  content: ProseProps
}

function TipTapProseComponent({ content }: TipTapComponentProps) {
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
    savedPageState,
    setDrawerState,
    setSavedPageState,
    previewPageState,
    setPreviewPageState,
    currActiveIdx,
    addedBlockIndex,
    setAddedBlockIndex,
  } = useEditorDrawerContext()

  const [isContentValid, setIsContentValid] = useState(() =>
    isValidProse(content),
  )

  const { savePageBlob, isSaving } = useSavePageBlob()

  const updatePageState = (editorContent: JSONContent | undefined) => {
    const updatedBlocks = Array.from(previewPageState.content)
    updatedBlocks[currActiveIdx] = editorContent as ProseProps
    const newPageState = {
      ...previewPageState,
      content: updatedBlocks,
    }
    setPreviewPageState(newPageState)
    setIsContentValid(isValidProse(editorContent))
  }

  const editor = useTextEditor({
    data: content,
    handleChange: updatePageState,
  })

  const handleDeleteBlock = useCallback(async () => {
    const updatedBlocks = Array.from(savedPageState.content)
    updatedBlocks.splice(currActiveIdx, 1)
    const newPageState = {
      ...previewPageState,
      content: updatedBlocks,
    }
    if (await savePageBlob(newPageState)) {
      setAddedBlockIndex(null)
      onDeleteBlockModalClose()
    }
  }, [
    currActiveIdx,
    onDeleteBlockModalClose,
    previewPageState,
    savePageBlob,
    savedPageState.content,
    setAddedBlockIndex,
  ])

  const handleDiscardChanges = () => {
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
  }

  const handleSaveChanges = useCallback(() => {
    void savePageBlob(previewPageState).then((didSave) => {
      if (didSave) {
        setAddedBlockIndex(null)
      }
    })
  }, [previewPageState, savePageBlob, setAddedBlockIndex])

  return (
    <>
      <DeleteBlockModal
        itemName={PROSE_COMPONENT_NAME}
        isOpen={isDeleteBlockModalOpen}
        onClose={onDeleteBlockModalClose}
        onDelete={handleDeleteBlock}
        isDeleting={isSaving}
      />

      <DiscardChangesModal
        isOpen={isDiscardChangesModalOpen}
        onClose={onDiscardChangesModalClose}
        onDiscard={handleDiscardChanges}
      />

      <VStack bg="white" h="100%" gap="0">
        <DrawerHeader
          isDisabled={isSaving}
          onBackClick={() => {
            if (!isEqual(previewPageState, savedPageState)) {
              onDiscardChangesModalOpen()
            } else {
              handleDiscardChanges()
            }
          }}
          label={`Edit ${PROSE_COMPONENT_NAME}`}
        />
        <Box w="100%" overflow="auto" flex={1}>
          <TiptapTextEditor editor={editor} />
        </Box>
        <Box
          bgColor="base.canvas.default"
          boxShadow="md"
          py="1.5rem"
          px="2rem"
          w="full"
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
              <Button
                w="100%"
                onClick={handleSaveChanges}
                isLoading={isSaving}
                isDisabled={!isContentValid}
              >
                Save changes
              </Button>
            </Box>
          </HStack>
        </Box>
      </VStack>
    </>
  )
}

export default TipTapProseComponent
