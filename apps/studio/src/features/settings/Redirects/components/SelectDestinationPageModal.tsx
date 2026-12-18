import {
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Text,
} from "@chakra-ui/react"
import { Button, ModalCloseButton } from "@opengovsg/design-system-react"
import { useState } from "react"
import { ResourceSelector } from "~/components/ResourceSelector"
import { trpc } from "~/utils/trpc"

interface SelectDestinationPageModalProps {
  isOpen: boolean
  siteId: number
  onClose: () => void
  // Receives the selected page's current full permalink. The redirect stores
  // this as a reference server-side, so the permalink is only what we show.
  onSelect: (permalink: string) => void
}

export const SelectDestinationPageModal = ({
  isOpen,
  siteId,
  onClose,
  onSelect,
}: SelectDestinationPageModalProps): JSX.Element => {
  const [selectedResourceId, setSelectedResourceId] = useState<string | null>(
    null,
  )
  const [isConfirming, setIsConfirming] = useState(false)
  const [hasConfirmError, setHasConfirmError] = useState(false)
  const utils = trpc.useUtils()

  const handleClose = () => {
    setSelectedResourceId(null)
    setHasConfirmError(false)
    onClose()
  }

  const handleConfirm = async () => {
    if (!selectedResourceId) {
      return
    }

    setIsConfirming(true)
    setHasConfirmError(false)
    try {
      // The selector's path is from when the page was clicked, and the page may
      // have moved since. The server turns this path back into a page on save,
      // so a stale path could point at nothing or at another page.
      const { fullPermalink } = await utils.resource.getWithFullPermalink.fetch(
        { siteId, resourceId: selectedResourceId },
        { staleTime: 0 },
      )
      onSelect(`/${fullPermalink}`)
      handleClose()
    } catch {
      setHasConfirmError(true)
    } finally {
      setIsConfirming(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose}>
      <ModalOverlay />
      <ModalContent>
        <ModalHeader mr="3.5rem">Redirect to a page on your site</ModalHeader>
        <ModalCloseButton size="lg" />

        <ModalBody>
          <Text textStyle="subhead-1" mb="0.75rem">
            Redirect to...
          </Text>

          <ResourceSelector
            interactionType="link"
            siteId={siteId}
            onChange={(resourceId) => {
              setSelectedResourceId(resourceId)
              setHasConfirmError(false)
            }}
            selectedResourceId={selectedResourceId ?? undefined}
          />
          {hasConfirmError && (
            <Text
              role="alert"
              textStyle="caption-2"
              color="utility.feedback.critical"
              mt="0.5rem"
            >
              We couldn't confirm this page. It may have been moved or deleted,
              so choose it again.
            </Text>
          )}
        </ModalBody>

        <ModalFooter>
          <Button
            isDisabled={!selectedResourceId}
            isLoading={isConfirming}
            onClick={() => void handleConfirm()}
          >
            Redirect here
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  )
}
