import { useFeatureValue } from "@growthbook/growthbook-react"
import {
  hasContactDetails,
  isDetailsConfirmationDue,
  useMe,
} from "~/features/me/api"
import { useIsUserIsomerAdmin } from "~/hooks/useIsUserIsomerAdmin"
import { IS_SITE_CONTACTS_ENABLED_FEATURE_KEY } from "~/lib/growthbook"
import { IsomerAdminRole } from "~prisma/generated/generatedEnums"

export const useProfileDetailsStatus = () => {
  const { me, isOnboarded } = useMe()
  const isSiteContactsEnabled = useFeatureValue<boolean>(
    IS_SITE_CONTACTS_ENABLED_FEATURE_KEY,
    false,
  )
  const { isAdmin: isIsomerAdmin, isLoading } = useIsUserIsomerAdmin({
    roles: Object.values(IsomerAdminRole),
    // This runs on every page via the avatar menu
    enabled: isSiteContactsEnabled,
  })

  // Isomer admins are exempt. Waiting for that check keeps the blocking modal
  // from flashing open for them.
  const requiresContactDetails =
    isSiteContactsEnabled && !isLoading && !isIsomerAdmin
  const isMissingDetails =
    !isOnboarded || (requiresContactDetails && !hasContactDetails(me))
  const isConfirmationDue =
    requiresContactDetails &&
    !isMissingDetails &&
    isDetailsConfirmationDue(me.detailsConfirmedAt)

  return { me, requiresContactDetails, isMissingDetails, isConfirmationDue }
}
