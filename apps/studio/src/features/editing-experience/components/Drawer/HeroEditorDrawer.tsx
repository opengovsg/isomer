import type { IsomerComponent } from "@opengovsg/isomer-components"
import { Box, Flex, useDisclosure } from "@chakra-ui/react"
import { Button } from "@opengovsg/design-system-react"
import { getComponentSchema } from "@opengovsg/isomer-components"
import { isEmpty, isEqual } from "lodash-es"
import { useCallback } from "react"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { useSavePageBlobWithAssetUpload } from "~/features/editing-experience/hooks/useSavePageBlobWithAssetUpload"
import { useQueryParse } from "~/hooks/useQueryParse"
import { ajv } from "~/utils/ajv"

import { pageSchema } from "../../schema"
import { DiscardChangesModal } from "../DiscardChangesModal"
import { ErrorProvider, useBuilderErrors } from "../form-builder/ErrorProvider"
import FormBuilder from "../form-builder/FormBuilder"
import { DrawerHeader } from "./DrawerHeader"

// NOTE: Must be module-scoped so the schema identity is stable across renders.
// getComponentSchema returns a fresh object per call; passing a new schema to
// JsonForms on every render makes its internal resync effect fire on each
// parent re-render, replacing in-progress form state with the (stale) data
// prop. Async writes (e.g. uploaded image src, which arrives ~10ms later via
// JsonForms' debounced onChange) get silently erased before reaching us.
const heroSchema = getComponentSchema({ component: "hero" })
const validateHeroFn = ajv.compile<IsomerComponent>(heroSchema)

export default function HeroEditorDrawer(): JSX.Element {
  const {
    isOpen: isDiscardChangesModalOpen,
    onOpen: onDiscardChangesModalOpen,
    onClose: onDiscardChangesModalClose,
  } = useDisclosure()
  const {
    setDrawerState,
    savedPageState,
    previewPageState,
    currActiveIdx,
    setPreviewPageState,
    modifiedAssets,
    setModifiedAssets,
  } = useEditorDrawerContext()

  const { pageId, siteId } = useQueryParse(pageSchema)
  const { savePageBlobWithAssetUpload, isSaving } =
    useSavePageBlobWithAssetUpload({
      pageId,
      siteId,
    })

  const handleSaveChanges = useCallback(async () => {
    await savePageBlobWithAssetUpload({
      previewPageState,
      setPreviewPageState,
      modifiedAssets,
      setModifiedAssets,
      uploadBlockIdx: currActiveIdx,
      onAfterCommit: () => setDrawerState({ state: "root" }),
    })
  }, [
    currActiveIdx,
    modifiedAssets,
    previewPageState,
    savePageBlobWithAssetUpload,
    setDrawerState,
    setModifiedAssets,
    setPreviewPageState,
  ])

  const handleDiscardChanges = useCallback(() => {
    setPreviewPageState(savedPageState)
    onDiscardChangesModalClose()
    setDrawerState({ state: "root" })
  }, [
    onDiscardChangesModalClose,
    savedPageState,
    setDrawerState,
    setPreviewPageState,
  ])

  const handleChange = useCallback(
    (data: IsomerComponent) => {
      setPreviewPageState((oldPageState) => {
        const updatedBlocks = Array.from(oldPageState.content)
        updatedBlocks[currActiveIdx] = data
        return { ...oldPageState, content: updatedBlocks }
      })
    },
    [currActiveIdx, setPreviewPageState],
  )

  return (
    <>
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
          label="Edit Hero banner"
        />

        <ErrorProvider>
          <Box px="1.5rem" py="1rem" flex={1} overflow="auto">
            <Box mb="1rem">
              <FormBuilder<IsomerComponent>
                schema={heroSchema}
                validateFn={validateHeroFn}
                data={previewPageState.content[0]}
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
            <SaveButton onClick={handleSaveChanges} isLoading={isSaving} />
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
  onClick: () => void | Promise<void>
  isLoading: boolean
}) => {
  const { errors } = useBuilderErrors()

  return (
    <Button
      w="100%"
      isLoading={isLoading}
      isDisabled={!isEmpty(errors)}
      onClick={() => void onClick()}
    >
      Save changes
    </Button>
  )
}
