import {
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Text,
  VStack,
} from "@chakra-ui/react"
import { Button, useToast } from "@opengovsg/design-system-react"
import { useAtomValue, useSetAtom } from "jotai"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import { useIsSingpassEnabled } from "~/hooks/useIsSingpassEnabled"
import { captureSiteEvent } from "~/lib/posthogCapture"
import { trpc } from "~/utils/trpc"

import {
  DEFAULT_REMOVE_USER_MODAL_STATE,
  removeUserModalAtom,
} from "../../atoms"
import { SingpassConditionalTooltip } from "../SingpassConditionalTooltip"
import { MainPocWarning } from "../UserPermissionModal/Banners"
import { UserInfoContent } from "./UserInfoContent"

export const RemoveUserModal = () => {
  const toast = useToast()
  const utils = trpc.useUtils()

  const { siteId, userId, isMainPoc } = useAtomValue(removeUserModalAtom)
  const setRemoveUserModalState = useSetAtom(removeUserModalAtom)
  const onClose = () => setRemoveUserModalState(DEFAULT_REMOVE_USER_MODAL_STATE)

  const { isSingpassEnabled } = useIsSingpassEnabled()

  const { mutate, isPending } = trpc.user.delete.useMutation({
    onSettled: onClose,
    onSuccess: (result, variables) => {
      // Closing the modal resets its siteId, so read the one this request used.
      captureSiteEvent("site_user_removed", variables.siteId)
      void utils.user.list.invalidate()
      void utils.user.count.invalidate()
      toast({
        status: "success",
        title: `Removed ${result.email} from site.`,
        ...BRIEF_TOAST_SETTINGS,
      })
    },
    onError: (err) => {
      toast({
        status: "error",
        title: "Failed to remove user",
        description: err.message,
        ...BRIEF_TOAST_SETTINGS,
      })
    },
  })

  const onRemoveUser = () => {
    mutate({ siteId, userId })
  }

  return (
    <Modal isOpen={!!siteId && !!userId} onClose={onClose}>
      <ModalOverlay>
        <ModalContent>
          <ModalHeader mr="3.5rem">Remove user from this site?</ModalHeader>
          <ModalCloseButton size="lg" />
          <ModalBody>
            <VStack gap="1rem">
              <UserInfoContent siteId={siteId} userId={userId} />
              <Text textStyle="body-1" color="base.content.default">
                This user will no longer be able to access this site on Studio.
                We won't notify them, but they'll know after logging in to
                Studio.
              </Text>
              {isMainPoc && (
                <MainPocWarning>
                  This user is a main POC. After removing them, check that the
                  site still has a main POC.
                </MainPocWarning>
              )}
            </VStack>
          </ModalBody>
          <ModalFooter gap="1rem">
            <Button
              variant="clear"
              color="base.content.default"
              onClick={onClose}
            >
              No, cancel
            </Button>
            <SingpassConditionalTooltip>
              <Button
                colorScheme="critical"
                variant="solid"
                onClick={onRemoveUser}
                isLoading={isPending}
                isDisabled={!isSingpassEnabled}
              >
                Remove user
              </Button>
            </SingpassConditionalTooltip>
          </ModalFooter>
        </ModalContent>
      </ModalOverlay>
    </Modal>
  )
}
