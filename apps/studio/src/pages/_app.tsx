import "@fontsource/ibm-plex-mono" // Import if using code textStyles.
import "inter-ui/inter.css" // Strongly recommended.
import "../styles/tiptap.scss"
import type { AppProps, AppType } from "next/app"
import { Skeleton, Stack } from "@chakra-ui/react"
import { datadogRum } from "@datadog/browser-rum"
import { GrowthBook } from "@growthbook/growthbook"
import { GrowthBookProvider } from "@growthbook/growthbook-react"
import { ThemeProvider } from "@opengovsg/design-system-react"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { useRouter } from "next/router"
import { ErrorBoundary } from "react-error-boundary"
import { AppBanner } from "~/components/AppBanner"
import { EnvProvider } from "~/components/AppProviders"
import { DefaultFallback } from "~/components/ErrorBoundary/DefaultFallback"
import Suspense from "~/components/Suspense"
import { VersionWrapper } from "~/components/VersionWrapper"
import { env } from "~/env.mjs"
import { LoginStateProvider } from "~/features/auth"
import { ROUTE_CHANGE_ABORT_MESSAGE } from "~/hooks/useNavigationEffect"
import {
  applyGrowthBookOverride,
  createOfflineGrowthBook,
} from "~/lib/growthbookOffline"
import { type NextPageWithLayout } from "~/lib/types"
import { DefaultLayout } from "~/templates/layouts/DefaultLayout"
import { theme } from "~/theme"
import { trpc } from "~/utils/trpc"

type AppPropsWithAuthAndLayout = AppProps & {
  Component: NextPageWithLayout
}

// E2E sessions would otherwise be billed as real RUM sessions.
if (env.NEXT_PUBLIC_APP_ENV !== "test") {
  datadogRum.setGlobalContextProperty("team", "isomer")
  datadogRum.setGlobalContextProperty("product", "isomer")
  datadogRum.init({
    applicationId: "32c64617-51e3-4a6e-a977-ad113021ffae",
    clientToken: "pub89baaf356268edcb9ed95847d7c5d679",
    // `site` refers to the Datadog site parameter of your organization
    // see https://docs.datadoghq.com/getting_started/site/
    site: "datadoghq.com",
    service: "isomer-next",
    env: env.NEXT_PUBLIC_APP_ENV,
    version: env.NEXT_PUBLIC_APP_VERSION,
    sessionSampleRate: 100,
    sessionReplaySampleRate: 100,
    trackUserInteractions: true,
    trackResources: true,
    trackLongTasks: true,
    defaultPrivacyLevel: "mask-user-input",
    // Unsaved-changes guards abort navigation by throwing, which would report
    // every blocked route change as an unhandled rejection.
    beforeSend: (event) =>
      !(
        event.type === "error" &&
        event.error.message.includes(ROUTE_CHANGE_ABORT_MESSAGE)
      ),
    // inject tracing information inside headers, to correlate RUM with backend traces
    allowedTracingUrls: [
      (url) => {
        if (!env.NEXT_PUBLIC_APP_URL) {
          return false
        }
        return url.includes(env.NEXT_PUBLIC_APP_URL)
      },
    ],
  })
}

// Next inlines NEXT_PUBLIC_APP_ENV at build time. E2E builds with .env.test.
const gb =
  env.NEXT_PUBLIC_APP_ENV === "test"
    ? createOfflineGrowthBook()
    : new GrowthBook({
        apiHost: "https://cdn.growthbook.io",
        clientKey: env.NEXT_PUBLIC_GROWTHBOOK_CLIENT_KEY,
        enabled: true,
      })

if (env.NEXT_PUBLIC_APP_ENV !== "test") {
  void gb.init({
    // Optional, enable streaming updates
    streaming: true,
  })
} else if (typeof window !== "undefined") {
  // E2E uses the offline client, so CDN route stubs never reach feature
  // reads. Tests call this after load; setForcedFeatures re-renders subscribers.
  ;(
    window as Window & {
      __e2eSetGrowthBookFeature?: (key: string, value: unknown) => void
    }
  ).__e2eSetGrowthBookFeature = (key, value) => {
    applyGrowthBookOverride(gb, key, value)
  }
}

const MyApp = ((props: AppPropsWithAuthAndLayout) => {
  // ErrorBoundary keeps the fallback until resetKeys changes. asPath remounts
  // children after the error-screen CTAs navigate away.
  const { asPath } = useRouter()

  return (
    <EnvProvider env={env}>
      <LoginStateProvider>
        <ThemeProvider theme={theme}>
          <GrowthBookProvider growthbook={gb}>
            <ErrorBoundary
              FallbackComponent={DefaultFallback}
              resetKeys={[asPath]}
            >
              <Suspense fallback={<Skeleton width="100%" height="$100vh" />}>
                <Stack spacing={0} height="$100vh" flexDirection="column">
                  <AppBanner />
                  <VersionWrapper />
                  <ChildWithLayout {...props} />
                  {
                    // oxlint-disable-next-line node/no-process-env
                    process.env.NODE_ENV !== "production" && (
                      <ReactQueryDevtools initialIsOpen={false} />
                    )
                  }
                </Stack>
              </Suspense>
            </ErrorBoundary>
          </GrowthBookProvider>
        </ThemeProvider>
      </LoginStateProvider>
    </EnvProvider>
  )
}) as AppType

// This is needed so suspense will be triggered for anything within the LayoutComponents which uses useSuspenseQuery
function ChildWithLayout({ Component, pageProps }: AppPropsWithAuthAndLayout) {
  const getLayout =
    Component.getLayout ?? ((page) => <DefaultLayout>{page}</DefaultLayout>)

  return <>{getLayout(<Component {...pageProps} />)}</>
}

export default trpc.withTRPC(MyApp)
