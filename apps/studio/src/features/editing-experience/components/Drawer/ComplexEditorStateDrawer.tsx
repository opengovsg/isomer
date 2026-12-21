import type { IsomerComponent } from "@opengovsg/isomer-components"
import type { ModifiedAsset } from "~/types/assets"
import { Box, Flex, HStack, useDisclosure } from "@chakra-ui/react"
import { Button, IconButton, useToast } from "@opengovsg/design-system-react"
import { getComponentSchema } from "@opengovsg/isomer-components"
import { cloneDeep, isEmpty, isEqual } from "lodash-es"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { BiTrash } from "react-icons/bi"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import { useEditorDrawerContext } from "~/contexts/EditorDrawerContext"
import { useQueryParse } from "~/hooks/useQueryParse"
import { useUploadAssetMutation } from "~/hooks/useUploadAssetMutation"
import { captureSiteEvent } from "~/lib/posthogCapture"
import { ajv } from "~/utils/ajv"
import { trpc } from "~/utils/trpc"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { pageSchema } from "../../schema"
import { CHANGES_SAVED_PLEASE_PUBLISH_MESSAGE } from "../constants"
import { DeleteBlockModal } from "../DeleteBlockModal"
import { DiscardChangesModal } from "../DiscardChangesModal"
import { ErrorProvider, useBuilderErrors } from "../form-builder/ErrorProvider"
import FormBuilder from "../form-builder/FormBuilder"
import { revealEmptyTableCaptions } from "../TableCaption/captionValidation"
import { normalizeTableCaptionsInContent } from "../TableCaption/utils"
import { uploadModifiedAssets } from "../utils"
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
    type,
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
  const toast = useToast()

  const { pageId, siteId } = useQueryParse(pageSchema)
  const utils = trpc.useUtils()

  const { mutate: savePage, isPending: isSavingPage } =
    trpc.page.updatePageBlob.useMutation({
      onSuccess: async () => {
        captureSiteEvent("page_changes_saved", siteId)
        await utils.page.readPageAndBlob.invalidate({ pageId, siteId })
        await utils.page.readPage.invalidate({ pageId, siteId })
        if (type === ResourceType.CollectionPage) {
          void utils.collection.countFilterUsage.invalidate()
        }
        toast({
          status: "success",
          title: CHANGES_SAVED_PLEASE_PUBLISH_MESSAGE,
          ...BRIEF_TOAST_SETTINGS,
        })
      },
    })

  const { mutateAsync: uploadAsset, isPending: isUploadingAsset } =
    useUploadAssetMutation({ siteId, resourceId: String(pageId) })

  const handleDeleteBlock = useCallback(() => {
    // Save already owns the page write. A delete now can finish first and then
    // be overwritten when the in-flight save lands.
    if (isSavePendingRef.current) return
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
    onDeleteBlockModalClose()
    setDrawerState({ state: "root" })
    setAddedBlockIndex(null)
    savePage({
      pageId,
      siteId,
      content: JSON.stringify(newPageState),
    })
    // NOTE: This chunk needs to be AFTER `setDrawerState`.
    // This is because we set the state of the drawer and then
    // use `flushSync` to force a re-render.
    // As this state is also read by `FormBuilder`,
    // setting the state here will lead to a crash
    // as the component will then re-render with an invalid
    // state being fed to `FormBuilder`.
    setSavedPageState(newPageState)
    setPreviewPageState(newPageState)
  }, [
    currActiveIdx,
    onDeleteBlockModalClose,
    pageId,
    previewPageState,
    savePage,
    savedPageState.content,
    setAddedBlockIndex,
    setDrawerState,
    setPreviewPageState,
    setSavedPageState,
    siteId,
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

  const previewPageStateRef = useRef(previewPageState)
  useEffect(() => {
    previewPageStateRef.current = previewPageState
  }, [previewPageState])
  const isMountedRef = useRef(true)
  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])
  const [isSavePending, setIsSavePending] = useState(false)
  const isSavePendingRef = useRef(false)

  const finishPendingSave = useCallback(() => {
    isSavePendingRef.current = false
    if (isMountedRef.current) setIsSavePending(false)
  }, [])

  const handleSave = useCallback(async () => {
    if (isSavePendingRef.current) return
    if (revealEmptyTableCaptions()) return
    isSavePendingRef.current = true
    setIsSavePending(true)
    // JsonForms emits accordion edits about 10ms later. Wait so Save writes
    // the caption the live editor just validated.
    await new Promise((resolve) => {
      setTimeout(resolve, 50)
    })
    if (!isMountedRef.current) {
      finishPendingSave()
      return
    }
    if (revealEmptyTableCaptions()) {
      finishPendingSave()
      return
    }
    const latestPageState = previewPageStateRef.current
    let newPageState = normalizeTableCaptionsInContent(latestPageState)

    if (modifiedAssets.length > 0) {
      const updatedBlocks = Array.from(latestPageState.content)
      const newBlock = cloneDeep(updatedBlocks[currActiveIdx])

      if (!newBlock) {
        finishPendingSave()
        return
      }

      const isUploadingSuccessful = await uploadModifiedAssets({
        block: newBlock,
        modifiedAssets,
        uploadAsset,
        onSuccess: (block: IsomerComponent) => {
          updatedBlocks[currActiveIdx] = block
          newPageState = normalizeTableCaptionsInContent({
            ...latestPageState,
            content: updatedBlocks,
          })
        },
        onError: (failedUploads: ModifiedAsset[]) => {
          // The drawer can unmount while the upload is still in flight.
          // Writing the pre-upload snapshot then would restore a block the
          // author already deleted.
          if (!isMountedRef.current) return

          const failedUploadsCount = failedUploads.length
          const totalUploadsCount = modifiedAssets.length

          toast({
            title: "Error uploading files/images",
            description: `An error occurred while uploading ${failedUploadsCount}/${totalUploadsCount} files/images. Please try again later.`,
            status: "error",
            ...BRIEF_TOAST_SETTINGS,
          })

          // NOTE: Do not save page if there are errors uploading assets
          setModifiedAssets(failedUploads)
          setPreviewPageState(newPageState)
        },
      })

      if (!isUploadingSuccessful) {
        finishPendingSave()
        return
      }
    }

    if (!isMountedRef.current) {
      finishPendingSave()
      return
    }

    savePage(
      {
        pageId,
        siteId,
        content: JSON.stringify(newPageState),
      },
      {
        onSuccess: () => {
          setModifiedAssets([])
          setPreviewPageState(newPageState)
          setSavedPageState(newPageState)
          setDrawerState({ state: "root" })
          setAddedBlockIndex(null)
        },
        onSettled: () => {
          finishPendingSave()
        },
      },
    )
  }, [
    currActiveIdx,
    finishPendingSave,
    modifiedAssets,
    pageId,
    savePage,
    setAddedBlockIndex,
    setDrawerState,
    setModifiedAssets,
    setPreviewPageState,
    setSavedPageState,
    siteId,
    toast,
    uploadAsset,
  ])

  const isLoading = isSavingPage || isUploadingAsset || isSavePending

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
      />

      <DiscardChangesModal
        isOpen={isDiscardChangesModalOpen}
        onClose={onDiscardChangesModalClose}
        onDiscard={handleDiscardChanges}
      />

      <Flex flexDir="column" position="relative" h="100%" w="100%">
        <DrawerHeader
          isDisabled={isLoading}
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
                isDisabled={isLoading}
                onClick={onDeleteBlockModalOpen}
              />
              <Box w="100%">
                <SaveButton
                  onClick={handleSave}
                  isLoading={isLoading}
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
  onClick: () => void
  isLoading: boolean
  isNonEditableBlock: boolean
}) => {
  const { errors } = useBuilderErrors()

  return (
    <Button
      w="100%"
      isLoading={isLoading}
      isDisabled={isNonEditableBlock || !isEmpty(errors)}
      onClick={onClick}
    >
      Save changes
    </Button>
  )
}
