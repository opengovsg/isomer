import { Icon, IconButton } from "@chakra-ui/react"
import { useToast } from "@opengovsg/design-system-react"
import { BiSolidStar, BiStar } from "react-icons/bi"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import { useIsSingpassEnabled } from "~/hooks/useIsSingpassEnabled"
import { trpc } from "~/utils/trpc"

import { SingpassConditionalTooltip } from "../SingpassConditionalTooltip"

interface MainPocCellProps {
  siteId: number
  userId: string
  userLabel: string
  isMainPoc: boolean
  canEdit: boolean
}

export const MainPocCell = ({
  siteId,
  userId,
  userLabel,
  isMainPoc,
  canEdit,
}: MainPocCellProps) => {
  const toast = useToast(BRIEF_TOAST_SETTINGS)
  const utils = trpc.useUtils()
  const { isSingpassEnabled } = useIsSingpassEnabled()

  const { mutate: setMainPoc, isPending } = trpc.user.setMainPoc.useMutation({
    onSuccess: () => {
      void utils.user.list.invalidate()
      void utils.user.hasMainPoc.invalidate({ siteId })
    },
    onError: (error) => {
      toast({
        status: "error",
        title: "Failed to update main point of contact",
        description: error.message,
      })
    },
  })

  if (!canEdit) {
    // Empty stars are hidden so nothing looks clickable
    return isMainPoc ? (
      <Icon
        as={BiSolidStar}
        role="img"
        aria-label={`${userLabel} is a main point of contact`}
        color="utility.feedback.warning"
        boxSize="1.25rem"
      />
    ) : null
  }

  return (
    <SingpassConditionalTooltip shouldWrapChildren>
      <IconButton
        variant="clear"
        colorScheme="neutral"
        size="sm"
        icon={<Icon as={isMainPoc ? BiSolidStar : BiStar} boxSize="1.25rem" />}
        color={isMainPoc ? "utility.feedback.warning" : undefined}
        aria-label={`Mark ${userLabel} as a main point of contact`}
        aria-pressed={isMainPoc}
        isLoading={isPending}
        isDisabled={!isSingpassEnabled}
        // Disabled buttons drop pointer events, so the tooltip span around
        // this button would never see the hover
        pointerEvents={isSingpassEnabled ? undefined : "none"}
        onClick={() => setMainPoc({ siteId, userId, isMainPoc: !isMainPoc })}
      />
    </SingpassConditionalTooltip>
  )
}
