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
import { addDays } from "date-fns"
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

  // Dismissing lasts a day, whatever happens to the tab or login
  const dismissedAtKey = `main-poc-nudge-dismissed-at-${siteId}`
  const [isDismissed, setIsDismissed] = useState(() => {
    if (typeof window === "undefined") {
      return false
    }

    // A missing or unreadable value becomes 0 or NaN, which is never recent
    const dismissedAt = Number(window.localStorage.getItem(dismissedAtKey))
    return Date.now() < addDays(dismissedAt, 1).getTime()
  })

  const dismiss = () => {
    window.localStorage.setItem(dismissedAtKey, String(Date.now()))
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
                We contact the main POC first in an emergency, such as a
                security issue, and about important changes to your site.
                Without one, we may not reach the right person in time.
              </Text>
              <Text>
                On the Users page, select the{" "}
                <Text as="span" fontWeight="bold">
                  star
                </Text>{" "}
                beside an Admin’s name to make them the main POC. We recommend
                at least two, in case one is away.
              </Text>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <HStack gap="1rem">
              <Button variant="clear" colorScheme="neutral" onClick={dismiss}>
                Remind me tomorrow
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
