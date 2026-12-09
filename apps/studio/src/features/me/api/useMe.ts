import { useGrowthBook } from "@growthbook/growthbook-react"
import { useRouter } from "next/router"
import { useCallback, useMemo } from "react"
import { useLoginState } from "~/features/auth"
import { useIsSingpassEnabled } from "~/hooks/useIsSingpassEnabled"
import { withPosthog } from "~/lib/posthog"
import { captureEvent } from "~/lib/posthogCapture"
import { trpc } from "~/utils/trpc"

import { isUserOnboarded } from "./isUserOnboarded"

export const useMe = () => {
  const [me] = trpc.me.get.useSuspenseQuery()
  const router = useRouter()
  const gb = useGrowthBook()
  const { isSingpassEnabled } = useIsSingpassEnabled()

  const { removeLoginStateFlag } = useLoginState()
  const logoutMutation = trpc.auth.logout.useMutation()

  const logout = useCallback(
    (redirectToSignIn = true) => {
      return logoutMutation.mutate(undefined, {
        onSuccess: () => {
          captureEvent("user_logged_out")
          void withPosthog((posthog) => posthog.reset())
          void gb.setAttributes({})
          removeLoginStateFlag()
          if (redirectToSignIn) {
            void router.push("/sign-in")
          }
        },
      })
    },
    [gb, logoutMutation, removeLoginStateFlag, router],
  )

  const isOnboarded = useMemo(
    () => isUserOnboarded({ ...me, isPhoneRequired: isSingpassEnabled }),
    [me, isSingpassEnabled],
  )

  return { me, logout, isOnboarded }
}
