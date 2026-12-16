import { useRouter } from "next/router"
import { useEffect } from "react"
import { FullscreenSpinner } from "~/components/FullscreenSpinner"
import { useLoginState } from "~/features/auth"
import { usePostHogCaptureOnceReady } from "~/hooks/usePostHogCaptureOnceReady"
import { captureEvent } from "~/lib/posthogCapture"
import { callbackUrlSchema } from "~/schemas/url"
import { trpc } from "~/utils/trpc"

import { oneGovSgFailurePath } from "../oneGovSgRedirect"

const queryValue = (value: string | string[] | undefined): string | undefined =>
  typeof value === "string" && value.length > 0 ? value : undefined

const RedirectToSignIn = (): JSX.Element => {
  const router = useRouter()

  useEffect(() => {
    void router.replace(oneGovSgFailurePath())
  }, [router])

  return <FullscreenSpinner />
}

interface CompleteOneGovSgLoginProps {
  state: string
  iss: string
  code?: string
  error?: string
}

const CompleteOneGovSgLogin = (
  input: CompleteOneGovSgLoginProps,
): JSX.Element => {
  const router = useRouter()
  const utils = trpc.useUtils()
  const { setHasLoginStateFlag, removeLoginStateFlag } = useLoginState()

  // A code can be exchanged only once, so never retry or refetch.
  const { data, error } = trpc.auth.oneGovSg.callback.useQuery(input, {
    retry: false,
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  })

  usePostHogCaptureOnceReady(!!data?.isLoggedIn, () => {
    captureEvent("user_logged_in", { method: "one.gov.sg" })
  })

  useEffect(() => {
    if (!data) {
      return
    }

    // The callback ended any Studio session, so a leftover flag is stale and
    // would make the next sign-in page redirect away.
    if (data.isLoggedIn) {
      setHasLoginStateFlag()
      void utils.me.get.invalidate()
    } else {
      removeLoginStateFlag()
    }

    void router.replace(callbackUrlSchema.parse(data.redirectUrl))
  }, [data, removeLoginStateFlag, router, setHasLoginStateFlag, utils.me.get])

  useEffect(() => {
    if (error) {
      removeLoginStateFlag()
      void router.replace(oneGovSgFailurePath(error.data?.code))
    }
  }, [error, removeLoginStateFlag, router])

  return <FullscreenSpinner />
}

/**
 * Handles the redirect back from one.gov.sg. The server validates and consumes
 * the login, including one.gov.sg error responses.
 */
export const OneGovSgCallback = (): JSX.Element => {
  const router = useRouter()

  if (!router.isReady) {
    return <FullscreenSpinner />
  }

  const state = queryValue(router.query.state)
  const iss = queryValue(router.query.iss)

  if (!state || !iss) {
    return <RedirectToSignIn />
  }

  return (
    <CompleteOneGovSgLogin
      state={state}
      iss={iss}
      code={queryValue(router.query.code)}
      error={queryValue(router.query.error)}
    />
  )
}
