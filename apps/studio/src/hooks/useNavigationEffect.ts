import { useRouter } from "next/router"
import { useEffect } from "react"

export const ROUTE_CHANGE_ABORT_MESSAGE =
  "Error to abort router route change. Ignore this!"

interface UseNavigationEffectProps {
  isOpen?: boolean
  isDirty?: boolean
  callback: (url: string) => void
}
// NOTE: This hook is used to prevent navigation when there are unsaved changes (isDirty).
export const useNavigationEffect = ({
  isOpen,
  isDirty,
  callback,
}: UseNavigationEffectProps) => {
  const router = useRouter()

  useEffect(() => {
    const handleRouteChange = (url: string) => {
      if (isDirty) {
        router.events.off("routeChangeStart", handleRouteChange)
        callback(url)
        router.events.emit("routeChangeError")
        // oxlint-disable-next-line @typescript-eslint/only-throw-error
        throw ROUTE_CHANGE_ABORT_MESSAGE
      }
    }

    if (!isOpen) {
      router.events.on("routeChangeStart", handleRouteChange)
    }
    return () => {
      router.events.off("routeChangeStart", handleRouteChange)
    }
  }, [isOpen, router.events, isDirty])
}
