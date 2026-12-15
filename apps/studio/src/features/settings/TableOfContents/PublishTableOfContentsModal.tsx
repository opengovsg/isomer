import type { TableOfContentsDisplay } from "@opengovsg/isomer-components"
import {
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
} from "@chakra-ui/react"
import { Button } from "@opengovsg/design-system-react"
import { TABLE_OF_CONTENTS_DISPLAY_OPTIONS } from "@opengovsg/isomer-components"

interface PublishTableOfContentsModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  isLoading: boolean
  display: TableOfContentsDisplay
  pageCount: number
}

const getPageCountLabel = (pageCount: number) =>
  `${pageCount} ${pageCount === 1 ? "page" : "pages"}`

// Publishing changes every page with a table of contents at once, so it asks
// first and names how many pages change.
export const PublishTableOfContentsModal = ({
  isOpen,
  onClose,
  onConfirm,
  isLoading,
  display,
  pageCount,
}: PublishTableOfContentsModalProps) => {
  const isBar = display === TABLE_OF_CONTENTS_DISPLAY_OPTIONS.Bar
  const pageCountLabel = getPageCountLabel(pageCount)

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <ModalOverlay />
      <ModalContent overflow="hidden">
        <ModalHeader mr="3.5rem">
          {isBar
            ? "Show the table of contents as a bar?"
            : "Switch back to the box?"}
        </ModalHeader>
        <ModalCloseButton size="lg" />
        <ModalBody>
          {pageCount > 0
            ? `${pageCountLabel} will show the ${display} once you publish. You can switch back at any time.`
            : `No published page has a table of contents yet. Pages with 2 or more section headings will show the ${display}. You can switch back at any time.`}
        </ModalBody>
        <ModalFooter>
          <Button
            textColor="base.content.strong"
            colorScheme="neutral"
            variant="clear"
            size="sm"
            onClick={onClose}
            mr="0.25rem"
          >
            Cancel
          </Button>
          <Button size="sm" onClick={onConfirm} isLoading={isLoading}>
            {pageCount > 0 ? `Publish to ${pageCountLabel}` : "Publish"}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  )
}
