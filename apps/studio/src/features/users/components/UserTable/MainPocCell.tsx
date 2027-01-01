import { Icon, IconButton, Text, Tooltip } from "@chakra-ui/react"
import { useToast } from "@opengovsg/design-system-react"
import { BiSolidStar, BiStar } from "react-icons/bi"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import { useIsSingpassEnabled } from "~/hooks/useIsSingpassEnabled"
import { trpc } from "~/utils/trpc"

import { SingpassConditionalTooltip } from "../SingpassConditionalTooltip"

// The theme's warning yellow is 1.4:1 on white; icons need 3:1
const MAIN_POC_STAR_COLOR = "yellow.400"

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
    onSuccess: (_, variables) => {
      void utils.user.list.invalidate()
      void utils.user.hasMainPoc.invalidate({ siteId })
      toast({
        status: "success",
        title: variables.isMainPoc
          ? `${userLabel} is now a main POC`
          : `${userLabel} is no longer a main POC`,
      })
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
        color={MAIN_POC_STAR_COLOR}
        boxSize="1.25rem"
      />
    ) : (
      <Text textStyle="caption-2">-</Text>
    )
  }

  return (
    <SingpassConditionalTooltip shouldWrapChildren>
      {/* During a Singpass outage the wrapper explains the lock instead */}
      <Tooltip
        label={isMainPoc ? "Remove as main POC" : "Mark as main POC"}
        isDisabled={!isSingpassEnabled}
      >
        <IconButton
          variant="clear"
          colorScheme="neutral"
          size="sm"
          icon={
            <Icon as={isMainPoc ? BiSolidStar : BiStar} boxSize="1.25rem" />
          }
          color={isMainPoc ? MAIN_POC_STAR_COLOR : undefined}
          aria-label={`Mark ${userLabel} as a main point of contact`}
          aria-pressed={isMainPoc}
          isLoading={isPending}
          isDisabled={!isSingpassEnabled}
          // Disabled buttons drop pointer events, so the tooltip span around
          // this button would never see the hover
          pointerEvents={isSingpassEnabled ? undefined : "none"}
          onClick={() => setMainPoc({ siteId, userId, isMainPoc: !isMainPoc })}
        />
      </Tooltip>
    </SingpassConditionalTooltip>
  )
}
