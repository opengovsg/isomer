import {
  HStack,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Text,
} from "@chakra-ui/react"
import { Button, ModalCloseButton } from "@opengovsg/design-system-react"

interface DeleteBlockModalProps {
  itemName: string
  isOpen: boolean
  onClose: () => void
  onDelete: () => void | Promise<void>
  isDeleting?: boolean
}

export const DeleteBlockModal = ({
  itemName,
  isOpen,
  onClose,
  onDelete,
  isDeleting = false,
}: DeleteBlockModalProps): JSX.Element => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      closeOnEsc={!isDeleting}
      closeOnOverlayClick={!isDeleting}
    >
      <ModalOverlay />
      <ModalContent>
        <ModalHeader mr="3.5rem">
          Are you sure you want to delete {itemName}?
        </ModalHeader>

        <ModalCloseButton size="lg" isDisabled={isDeleting} />

        <ModalBody>
          <Text textStyle="body-1">This cannot be undone.</Text>
        </ModalBody>

        <ModalFooter>
          <HStack spacing="1rem">
            <Button
              variant="clear"
              colorScheme="neutral"
              onClick={onClose}
              isDisabled={isDeleting}
            >
              Go back to editing
            </Button>
            <Button
              variant="solid"
              colorScheme="critical"
              onClick={() => void onDelete()}
              isLoading={isDeleting}
            >
              Yes, delete
            </Button>
          </HStack>
        </ModalFooter>
      </ModalContent>
    </Modal>
  )
}
