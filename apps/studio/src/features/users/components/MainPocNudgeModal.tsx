import {
  HStack,
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Text,
  VStack,
} from "@chakra-ui/react"
import { Button } from "@opengovsg/design-system-react"
import { useRouter } from "next/router"
import { useState } from "react"
import { useIsSingpassEnabled } from "~/hooks/useIsSingpassEnabled"
import { trpc } from "~/utils/trpc"
import { RoleType } from "~prisma/generated/generatedEnums"

import { useProfileDetailsStatus } from "../useProfileDetailsStatus"

interface MainPocNudgeModalProps {
  siteId: number
}

// Mount with `key={siteId}`: the dismissal is read once per site
export const MainPocNudgeModal = ({ siteId }: MainPocNudgeModalProps) => {
  const router = useRouter()
  const { requiresContactDetails, isMissingDetails, isConfirmationDue } =
    useProfileDetailsStatus()

  const { data: roles } = trpc.resource.getRolesFor.useQuery({
    siteId,
    resourceId: null,
  })
  const isSiteAdmin = !!roles?.some(({ role }) => role === RoleType.Admin)
  const { isSingpassEnabled } = useIsSingpassEnabled()

  // requiresContactDetails already excludes Isomer admins, who also get an
  // implicit Admin role above. Stars are locked during a Singpass outage.
  const shouldCheck = requiresContactDetails && isSiteAdmin && isSingpassEnabled
  const {
    data: hasMainPoc,
    isSuccess: isMainPocCheckSuccess,
    isFetchedAfterMount,
  } = trpc.user.hasMainPoc.useQuery(
    { siteId },
    // A cached answer can predate a star change or the last POC's removal
    { enabled: shouldCheck, refetchOnMount: "always" },
  )
  const { data: site } = trpc.site.getSiteName.useQuery(
    { siteId },
    { enabled: shouldCheck },
  )

  // "Later" lasts for the browser session, so the nudge returns next time
  const dismissedKey = `main-poc-nudge-dismissed-${siteId}`
  const [isDismissed, setIsDismissed] = useState(
    () =>
      typeof window !== "undefined" &&
      window.sessionStorage.getItem(dismissedKey) !== null,
  )

  const dismiss = () => {
    window.sessionStorage.setItem(dismissedKey, "true")
    setIsDismissed(true)
  }

  const isOpen =
    shouldCheck &&
    // Never stack on top of the blocking profile modal
    !isMissingDetails &&
    !isConfirmationDue &&
    isFetchedAfterMount &&
    isMainPocCheckSuccess &&
    hasMainPoc === false &&
    !isDismissed

  return (
    <Modal isOpen={isOpen} onClose={dismiss}>
      <ModalOverlay>
        <ModalContent>
          <ModalHeader mr="3.5rem">
            Choose a main point of contact for this site
          </ModalHeader>
          <ModalBody>
            <VStack align="start" gap="1rem">
              <Text>
                No one on {site?.name ?? "this site"} is marked as the main
                point of contact (POC).
              </Text>
              <Text>
                We contact the main POC first about urgent matters, such as
                incidents, security issues and important changes to your site.
                Without one, we may not reach the right person in time.
              </Text>
              <Text>
                On the Users page, select the{" "}
                <Text as="span" fontWeight="bold">
                  star
                </Text>{" "}
                beside an Admin’s name to make them the main POC.
              </Text>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <HStack gap="1rem">
              <Button variant="clear" colorScheme="neutral" onClick={dismiss}>
                Later
              </Button>
              <Button
                onClick={() => void router.push(`/sites/${siteId}/users`)}
              >
                Go to Users page
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </ModalOverlay>
    </Modal>
  )
}
