import type { Dispatch, PropsWithChildren, SetStateAction } from "react"
import { useGrowthBook } from "@growthbook/growthbook-react"
import { useRouter } from "next/router"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react"
import { useInterval } from "usehooks-ts"

import {
  ONE_GOV_SG_ERROR_QUERY_KEY,
  oneGovSgSignInError,
} from "../oneGovSgRedirect"

type SignInStateType = "initial" | "verification" | "oneGovSg"
export type SignInErrorType = "unauthorized" | "oneGovSgFailed"

interface SignInState {
  timer: number
  resetTimer: () => void
  state: SignInStateType
  errorState: SignInErrorType | undefined
  setErrorState: Dispatch<SetStateAction<SignInErrorType | undefined>>
  vfnStepData: VfnStepData | undefined
  setVfnStepData: Dispatch<SetStateAction<VfnStepData | undefined>>
  proceedToVerification: () => void
  proceedToOneGovSg: () => void
  backToInitial: () => void
}

const SignInContext = createContext<SignInState | undefined>(undefined)

export const useSignInContext = () => {
  const context = useContext(SignInContext)

  if (context === undefined) {
    throw new Error(
      `Must use sign in context within ${SignInContextProvider.name}`,
    )
  }

  return context
}

interface SignInContextProviderProps {
  /**
   * The number of seconds to wait before allowing the user to resend the OTP.
   * @default 60
   */
  delayForResendSeconds?: number
}

export interface VfnStepData {
  email: string
  otpPrefix: string
  // Set when the OTP went by SMS instead of email
  maskedPhone?: string
}

export const SignInContextProvider = ({
  children,
  delayForResendSeconds = 60,
}: PropsWithChildren<SignInContextProviderProps>) => {
  const [state, setState] = useState<SignInStateType>("initial")
  const [errorState, setErrorState] = useState<SignInErrorType>()
  const [vfnStepData, setVfnStepData] = useState<VfnStepData>()
  const [timer, setTimer] = useState(delayForResendSeconds)

  const gb = useGrowthBook()
  const router = useRouter()

  // Read once per page load, not per step mount, so "Use a different email"
  // does not bring back an old one.gov.sg error.
  const oneGovSgError = oneGovSgSignInError(
    router.query[ONE_GOV_SG_ERROR_QUERY_KEY],
  )
  useEffect(() => {
    if (oneGovSgError) {
      setErrorState(oneGovSgError)
    }
  }, [oneGovSgError])

  const resetTimer = useCallback(
    () => setTimer(delayForResendSeconds),
    [delayForResendSeconds],
  )

  const proceedToVerification = useCallback(() => {
    setState("verification")
    setErrorState(undefined)
  }, [])

  const proceedToOneGovSg = useCallback(() => {
    setState("oneGovSg")
    setErrorState(undefined)
  }, [])

  const backToInitial = useCallback(() => {
    setState("initial")
    setVfnStepData(undefined)
    setErrorState(undefined)
    void gb.setAttributes({})
  }, [gb])

  // Start the resend timer once in the vfn step.
  useInterval(
    () => setTimer(timer - 1),
    // Stop interval if timer hits 0, else rerun every 1000ms.
    !!vfnStepData && timer > 0 ? 1000 : null,
  )

  return (
    <SignInContext.Provider
      value={{
        vfnStepData,
        setVfnStepData,
        timer,
        resetTimer,
        proceedToVerification,
        proceedToOneGovSg,
        backToInitial,
        state,
        errorState,
        setErrorState,
      }}
    >
      {children}
    </SignInContext.Provider>
  )
}
